import ExcelJS from "exceljs";
import { celdaSegura } from "@/modules/reportes/generadores/sanitize";
import { COLUMNAS_PLANTILLA, FILA_EJEMPLO } from "@/modules/importacion/constants";

export type FormatoPlantilla = "csv" | "xlsx";

/** Plantilla XLSX con cabeceras + una fila de ejemplo (texto neutralizado). */
async function plantillaXlsx(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Sistema de Gestión de Colegios";
  const ws = wb.addWorksheet("Colegios");
  ws.addRow([...COLUMNAS_PLANTILLA]);
  ws.getRow(1).font = { bold: true };
  ws.addRow(COLUMNAS_PLANTILLA.map((c) => celdaSegura(FILA_EJEMPLO[c])));
  ws.columns.forEach((col) => {
    col.width = 18;
  });
  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}

/** Plantilla CSV (UTF-8 con BOM para Excel) con cabeceras + fila de ejemplo. */
function plantillaCsv(): Buffer {
  const escape = (v: string) => {
    const safe = String(celdaSegura(v) ?? "");
    return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const lineas = [
    COLUMNAS_PLANTILLA.join(","),
    COLUMNAS_PLANTILLA.map((c) => escape(FILA_EJEMPLO[c])).join(","),
  ];
  return Buffer.from("﻿" + lineas.join("\r\n"), "utf8");
}

export async function generarPlantilla(formato: FormatoPlantilla): Promise<{ buffer: Buffer; filename: string; contentType: string }> {
  if (formato === "csv") {
    return { buffer: plantillaCsv(), filename: "plantilla-colegios.csv", contentType: "text/csv; charset=utf-8" };
  }
  return {
    buffer: await plantillaXlsx(),
    filename: "plantilla-colegios.xlsx",
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
}
