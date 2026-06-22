import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { generarXlsx } from "@/modules/reportes/generadores/excel";
import type { Reporte } from "@/modules/reportes/types";

function reporteDemo(): Reporte {
  return {
    tipo: "colegios",
    titulo: "Demo",
    generadoEn: new Date("2026-06-21T00:00:00Z"),
    alcance: "Global",
    tablas: [
      {
        titulo: "Datos",
        columnas: [
          { key: "nombre", header: "Nombre" },
          { key: "valor", header: "Valor" },
        ],
        filas: [
          { nombre: "=SUM(A1:A9)", valor: 10 },
          { nombre: "  @riesgo", valor: 0 },
          { nombre: "Colegio seguro", valor: 5 },
        ],
      },
    ],
  };
}

describe("generarXlsx", () => {
  it("genera un buffer y neutraliza fórmulas (incluido espacio inicial)", async () => {
    const buf = await generarXlsx(reporteDemo());
    expect(buf.length).toBeGreaterThan(0);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as Parameters<typeof wb.xlsx.load>[0]);
    const ws = wb.worksheets[0];
    // Fila 1 = encabezados; filas 2+ = datos.
    expect(ws.getRow(2).getCell(1).value).toBe("'=SUM(A1:A9)");
    expect(ws.getRow(3).getCell(1).value).toBe("'  @riesgo");
    expect(ws.getRow(4).getCell(1).value).toBe("Colegio seguro");
    // Los números no se tocan.
    expect(ws.getRow(2).getCell(2).value).toBe(10);
  });
});
