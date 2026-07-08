import ExcelJS from "exceljs";
import { ValidationError } from "@/lib/errors";

export const COLUMNAS_USO = ["codigo_colegio", "codigo_modulo", "periodo", "cantidad_uso", "porcentaje_uso", "usuarios_activos", "total_usuarios", "observacion"] as const;
export type ColumnaUso = (typeof COLUMNAS_USO)[number];
export type FilaUsoCruda = Partial<Record<ColumnaUso, string>> & { _fila: number };

const ALIAS: Record<string, ColumnaUso> = {
  codigo_colegio: "codigo_colegio",
  "codigo colegio": "codigo_colegio",
  colegio: "codigo_colegio",
  codigo_modulo: "codigo_modulo",
  "codigo modulo": "codigo_modulo",
  modulo: "codigo_modulo",
  periodo: "periodo",
  "periodo yyyy-mm": "periodo",
  cantidad_uso: "cantidad_uso",
  "cantidad uso": "cantidad_uso",
  cantidad: "cantidad_uso",
  porcentaje_uso: "porcentaje_uso",
  "porcentaje uso": "porcentaje_uso",
  porcentaje: "porcentaje_uso",
  usuarios_activos: "usuarios_activos",
  "usuarios activos": "usuarios_activos",
  total_usuarios: "total_usuarios",
  "total usuarios": "total_usuarios",
  observacion: "observacion",
  observaciones: "observacion",
};

function normalizar(h: string): string {
  return h.normalize("NFKD").replace(/[̀-ͯ]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
}

/** Lee una celda como texto SEGURO: nunca evalúa fórmulas ni macros. */
function celdaTexto(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value instanceof Date) return value.toISOString().slice(0, 7);
  if (typeof value === "object") {
    const v = value as unknown as Record<string, unknown>;
    if ("result" in v && v.result != null) return celdaTexto(v.result as ExcelJS.CellValue);
    if ("text" in v && typeof v.text === "string") return v.text.trim();
    if ("richText" in v && Array.isArray(v.richText)) return (v.richText as Array<{ text?: string }>).map((r) => r.text ?? "").join("").trim();
    if ("formula" in v) return "";
  }
  return "";
}

function mapearFila(headers: (ColumnaUso | null)[], valores: string[], fila: number): FilaUsoCruda {
  const out: FilaUsoCruda = { _fila: fila };
  headers.forEach((col, i) => {
    if (!col) return;
    const val = (valores[i] ?? "").trim();
    if (val) out[col] = val;
  });
  return out;
}

async function parseXlsx(buffer: Buffer): Promise<FilaUsoCruda[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  const ws = wb.worksheets[0];
  if (!ws) throw new ValidationError("El archivo no contiene hojas.");
  const filas: FilaUsoCruda[] = [];
  let headers: (ColumnaUso | null)[] = [];
  let dataIndex = 0;
  ws.eachRow((row, rowNumber) => {
    const raw = row.values as ExcelJS.CellValue[];
    const valores: string[] = [];
    for (let c = 1; c < raw.length; c++) valores[c - 1] = celdaTexto(raw[c]);
    if (rowNumber === 1) {
      headers = valores.map((h) => ALIAS[normalizar(h)] ?? null);
      return;
    }
    if (valores.every((v) => !v)) return;
    dataIndex++;
    filas.push(mapearFila(headers, valores, dataIndex));
  });
  return filas;
}

function parseCsvTexto(texto: string): string[][] {
  const filas: string[][] = [];
  let campo = "", enComillas = false;
  let fila: string[] = [];
  const s = texto.charCodeAt(0) === 0xfeff ? texto.slice(1) : texto;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (enComillas) {
      if (ch === '"') { if (s[i + 1] === '"') { campo += '"'; i++; } else enComillas = false; } else campo += ch;
      continue;
    }
    if (ch === '"') enComillas = true;
    else if (ch === ",") { fila.push(campo); campo = ""; }
    else if (ch === "\n") { fila.push(campo); filas.push(fila); fila = []; campo = ""; }
    else if (ch === "\r") { /* el \n cierra la fila */ }
    else campo += ch;
  }
  if (campo !== "" || fila.length > 0) { fila.push(campo); filas.push(fila); }
  return filas;
}

function parseCsv(buffer: Buffer): FilaUsoCruda[] {
  const matriz = parseCsvTexto(buffer.toString("utf8"));
  if (matriz.length === 0) return [];
  const headers = matriz[0].map((h) => ALIAS[normalizar(h)] ?? null);
  const filas: FilaUsoCruda[] = [];
  let dataIndex = 0;
  for (let r = 1; r < matriz.length; r++) {
    const valores = matriz[r].map((v) => v.trim());
    if (valores.every((v) => !v)) continue;
    dataIndex++;
    filas.push(mapearFila(headers, valores, dataIndex));
  }
  return filas;
}

/** Parsea XLSX/CSV a filas crudas (sin ejecutar fórmulas). Valida límites de tamaño y filas. */
export async function parseArchivoUso(buffer: Buffer, extension: ".csv" | ".xlsx", maxBytes: number, maxFilas: number): Promise<FilaUsoCruda[]> {
  if (buffer.byteLength > maxBytes) throw new ValidationError(`El archivo supera el tamaño máximo (${Math.round(maxBytes / 1024 / 1024)} MiB).`);
  const filas = extension === ".xlsx" ? await parseXlsx(buffer) : parseCsv(buffer);
  if (filas.length === 0) throw new ValidationError("El archivo no contiene filas de datos.");
  if (filas.length > maxFilas) throw new ValidationError(`El archivo tiene ${filas.length} filas; el máximo permitido es ${maxFilas}.`);
  return filas;
}
