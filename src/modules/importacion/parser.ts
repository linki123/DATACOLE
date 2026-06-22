import ExcelJS from "exceljs";
import { ValidationError } from "@/lib/errors";
import { IMPORT_MAX_BYTES, IMPORT_MAX_FILAS, type ColumnaPlantilla } from "@/modules/importacion/constants";

export type FilaCruda = Partial<Record<ColumnaPlantilla, string>> & { _fila: number };

/** Normaliza una cabecera: minúsculas, sin acentos, sin espacios extremos. */
function normalizarHeader(h: string): string {
  return h
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

// Alias de cabeceras → columna canónica. Tolerante con sinónimos comunes.
const ALIAS: Record<string, ColumnaPlantilla> = {
  codigo: "codigo",
  "codigo institucional": "codigo",
  nombre: "nombre",
  "nombre del colegio": "nombre",
  ciudad: "ciudad",
  distrito: "distrito",
  direccion: "distrito",
  telefono: "telefono",
  email: "email",
  correo: "email",
  "correo electronico": "email",
  url: "url",
  urlinstancia: "url",
  "url de instancia": "url",
  instancia: "url",
  estado: "estado",
  "estado operativo": "estado",
  "codigo del estado": "estado",
  "codigo estado": "estado",
  activo: "activo",
  asesor: "asesor",
  usuario: "asesor",
  username: "asesor",
  "correo del asesor": "asesor",
  contacto: "contacto",
  "contacto principal": "contacto",
  observaciones: "observaciones",
  observacion: "observaciones",
  notas: "observaciones",
};

/** Lee una celda de exceljs como texto SEGURO: nunca evalúa fórmulas. */
function celdaTexto(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object") {
    const v = value as unknown as Record<string, unknown>;
    // Fórmula: usar el RESULTADO precalculado, NUNCA la fórmula (no se ejecuta nada).
    if ("result" in v && v.result != null) return celdaTexto(v.result as ExcelJS.CellValue);
    if ("text" in v && typeof v.text === "string") return v.text.trim(); // hyperlink
    if ("richText" in v && Array.isArray(v.richText)) {
      return (v.richText as Array<{ text?: string }>).map((r) => r.text ?? "").join("").trim();
    }
    if ("formula" in v) return ""; // fórmula sin resultado: se ignora (no se ejecuta)
  }
  return "";
}

function mapearFila(headers: (ColumnaPlantilla | null)[], valores: string[], filaNum: number): FilaCruda {
  const fila: FilaCruda = { _fila: filaNum };
  headers.forEach((col, i) => {
    if (!col) return;
    const val = (valores[i] ?? "").trim();
    if (val) fila[col] = val;
  });
  return fila;
}

/** Parsea un buffer XLSX a filas crudas. */
async function parseXlsx(buffer: Buffer): Promise<FilaCruda[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  const ws = wb.worksheets[0];
  if (!ws) throw new ValidationError("El archivo no contiene hojas.");

  const filas: FilaCruda[] = [];
  let headers: (ColumnaPlantilla | null)[] = [];
  let dataIndex = 0;
  ws.eachRow((row, rowNumber) => {
    const valores: string[] = [];
    // row.values es 1-indexado (la posición 0 es undefined).
    const raw = row.values as ExcelJS.CellValue[];
    for (let c = 1; c < raw.length; c++) valores[c - 1] = celdaTexto(raw[c]);
    if (rowNumber === 1) {
      headers = valores.map((h) => ALIAS[normalizarHeader(h)] ?? null);
      return;
    }
    if (valores.every((v) => !v || v.trim() === "")) return; // fila vacía
    dataIndex++;
    filas.push(mapearFila(headers, valores, dataIndex));
  });
  return filas;
}

/** Parser CSV mínimo y robusto: comillas dobles, comas y saltos CRLF/LF. */
function parseCsvTexto(texto: string): string[][] {
  const filas: string[][] = [];
  let campo = "";
  let fila: string[] = [];
  let enComillas = false;
  // Quita BOM si existe.
  const s = texto.charCodeAt(0) === 0xfeff ? texto.slice(1) : texto;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (enComillas) {
      if (ch === '"') {
        if (s[i + 1] === '"') { campo += '"'; i++; } else enComillas = false;
      } else campo += ch;
      continue;
    }
    if (ch === '"') enComillas = true;
    else if (ch === ",") { fila.push(campo); campo = ""; }
    else if (ch === "\n") { fila.push(campo); filas.push(fila); fila = []; campo = ""; }
    else if (ch === "\r") { /* ignora; el \n cierra la fila */ }
    else campo += ch;
  }
  if (campo !== "" || fila.length > 0) { fila.push(campo); filas.push(fila); }
  return filas;
}

function parseCsv(buffer: Buffer): FilaCruda[] {
  const matriz = parseCsvTexto(buffer.toString("utf8"));
  if (matriz.length === 0) return [];
  const headers = matriz[0].map((h) => ALIAS[normalizarHeader(h)] ?? null);
  const filas: FilaCruda[] = [];
  let dataIndex = 0;
  for (let r = 1; r < matriz.length; r++) {
    const valores = matriz[r].map((v) => v.trim());
    if (valores.every((v) => !v)) continue;
    dataIndex++;
    filas.push(mapearFila(headers, valores, dataIndex));
  }
  return filas;
}

/**
 * Detecta el formato por la extensión del nombre saneado y parsea el buffer.
 * Valida límites de tamaño y de número de filas. No ejecuta fórmulas ni macros.
 */
export async function parseArchivo(buffer: Buffer, extension: ".csv" | ".xlsx"): Promise<FilaCruda[]> {
  if (buffer.byteLength > IMPORT_MAX_BYTES) {
    throw new ValidationError(`El archivo supera el tamaño máximo (${Math.round(IMPORT_MAX_BYTES / 1024 / 1024)} MiB).`);
  }
  const filas = extension === ".xlsx" ? await parseXlsx(buffer) : parseCsv(buffer);
  if (filas.length === 0) throw new ValidationError("El archivo no contiene filas de datos.");
  if (filas.length > IMPORT_MAX_FILAS) {
    throw new ValidationError(`El archivo tiene ${filas.length} filas; el máximo permitido es ${IMPORT_MAX_FILAS}.`);
  }
  return filas;
}
