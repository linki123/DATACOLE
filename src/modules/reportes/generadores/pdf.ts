import PDFDocument from "pdfkit";
import type { Reporte, ReporteTabla } from "@/modules/reportes/types";

const FONT_SIZE = 8;
const ROW_H = 14;
const CHAR_W = 4.6; // ancho medio aproximado por carácter a 8pt

function celdaTexto(v: string | number | null): string {
  if (v === null || v === undefined) return "";
  return String(v);
}

function truncar(texto: string, ancho: number): string {
  const max = Math.max(3, Math.floor(ancho / CHAR_W));
  return texto.length > max ? `${texto.slice(0, max - 1)}…` : texto;
}

function dibujarFila(
  doc: PDFKit.PDFDocument,
  valores: string[],
  anchos: number[],
  x0: number,
  y: number,
  negrita: boolean,
): void {
  doc.font(negrita ? "Helvetica-Bold" : "Helvetica").fontSize(FONT_SIZE).fillColor("#111111");
  let x = x0;
  valores.forEach((val, i) => {
    doc.text(truncar(val, anchos[i] - 4), x + 2, y + 3, { width: anchos[i] - 4, lineBreak: false });
    x += anchos[i];
  });
}

function renderTabla(doc: PDFKit.PDFDocument, tabla: ReporteTabla): void {
  const x0 = doc.page.margins.left;
  const usable = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const anchoCol = usable / tabla.columnas.length;
  const anchos = tabla.columnas.map(() => anchoCol);
  const headers = tabla.columnas.map((c) => c.header);
  const bottom = doc.page.height - doc.page.margins.bottom;

  doc.moveDown(0.5);
  doc.font("Helvetica-Bold").fontSize(11).fillColor("#111111").text(tabla.titulo);
  if (tabla.nota) doc.font("Helvetica-Oblique").fontSize(8).fillColor("#555555").text(tabla.nota);
  doc.fontSize(8).fillColor("#555555").text(`(${tabla.filas.length} fila[s])`);

  let y = doc.y + 2;
  const cabecera = () => {
    dibujarFila(doc, headers, anchos, x0, y, true);
    y += ROW_H;
    doc.moveTo(x0, y).lineTo(x0 + usable, y).strokeColor("#cccccc").stroke();
  };
  cabecera();

  if (tabla.filas.length === 0) {
    doc.font("Helvetica-Oblique").fontSize(8).fillColor("#777777").text("Sin datos.", x0 + 2, y + 3);
    doc.y = y + ROW_H;
    return;
  }

  for (const fila of tabla.filas) {
    if (y + ROW_H > bottom) {
      doc.addPage();
      y = doc.page.margins.top;
      cabecera();
    }
    dibujarFila(doc, tabla.columnas.map((c) => celdaTexto(fila[c.key] ?? null)), anchos, x0, y, false);
    y += ROW_H;
  }
  doc.y = y;
}

/** Genera el PDF en memoria (streaming a buffer; sin escribir en disco). */
export function generarPdf(reporte: Reporte): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 36 });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.font("Helvetica-Bold").fontSize(16).fillColor("#111111").text(reporte.titulo);
    doc.font("Helvetica").fontSize(9).fillColor("#555555").text(`Generado: ${reporte.generadoEn.toISOString()} · Alcance: ${reporte.alcance}`);

    for (const tabla of reporte.tablas) renderTabla(doc, tabla);

    doc.end();
  });
}
