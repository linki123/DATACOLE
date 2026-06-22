import ExcelJS from "exceljs";
import { celdaSegura } from "@/modules/reportes/generadores/sanitize";
import type { Reporte } from "@/modules/reportes/types";

/** Nombre de hoja válido para Excel: sin caracteres prohibidos y ≤ 31 chars, único. */
function sheetName(titulo: string, usados: Set<string>): string {
  let base = titulo.replace(/[*?:\\/[\]]/g, " ").trim().slice(0, 31) || "Hoja";
  let name = base;
  let i = 2;
  while (usados.has(name.toLowerCase())) {
    base = titulo.slice(0, 28);
    name = `${base} ${i++}`.slice(0, 31);
  }
  usados.add(name.toLowerCase());
  return name;
}

/**
 * Genera el XLSX en memoria. Todas las celdas de texto se neutralizan contra
 * fórmulas (apóstrofo inicial si empiezan por `= + - @` o control); exceljs escribe
 * cadenas como tipo texto (nunca como fórmula).
 */
export async function generarXlsx(reporte: Reporte): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Sistema de Gestión de Colegios";
  const usados = new Set<string>();

  for (const tabla of reporte.tablas) {
    const ws = wb.addWorksheet(sheetName(tabla.titulo, usados));
    ws.columns = tabla.columnas.map((c) => ({ header: c.header, key: c.key, width: 24 }));
    ws.getRow(1).font = { bold: true };
    for (const fila of tabla.filas) {
      const row: Record<string, string | number | null> = {};
      for (const c of tabla.columnas) row[c.key] = celdaSegura(fila[c.key] ?? null);
      ws.addRow(row);
    }
  }

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}
