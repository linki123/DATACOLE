import { reporteMinimoValido, type ReporteMinimoCampos } from "@/modules/recuperacion/induccion-estado";

/**
 * Estado de un reporte de inducción para las tarjetas (post-reunión). Reutiliza las
 * MISMAS reglas de evidencia mínima del servidor (no las duplica). El servidor valida
 * lo mismo al cerrar (ver `registrarReporteCore`).
 */
export type ReporteCardEstado = "PENDIENTE" | "INCOMPLETO" | "COMPLETO";

function lleno(v: string | null | undefined): boolean {
  return Boolean(v && v.trim().length > 0);
}

/** Campos mínimos que faltan para que un reporte sea válido (para mostrar "Falta: …"). */
export function faltantesReporte(c: ReporteMinimoCampos | null | undefined): string[] {
  const f: string[] = [];
  if (!lleno(c?.responsableUserId)) f.push("responsable");
  if (!lleno(c?.registroHelpdesk)) f.push("registro Helpdesk");
  if (!lleno(c?.capturaUrl) && !lleno(c?.grabacionUrl)) f.push("captura o grabación");
  if (!lleno(c?.acuerdosCierre)) f.push("acuerdos de cierre");
  if (!lleno(c?.proximaAccion)) f.push("próxima acción");
  if (!c?.proximaFecha) f.push("próxima fecha");
  return f;
}

/**
 * Clasifica el reporte de una inducción asociado a una reunión:
 *  - PENDIENTE: aún no existe reporte.
 *  - COMPLETO: existe y cumple la evidencia mínima.
 *  - INCOMPLETO: existe pero faltan campos mínimos.
 */
export function estadoReporteCard(campos: ReporteMinimoCampos | null | undefined): { estado: ReporteCardEstado; faltantes: string[] } {
  if (!campos) return { estado: "PENDIENTE", faltantes: faltantesReporte(null) };
  if (reporteMinimoValido(campos)) return { estado: "COMPLETO", faltantes: [] };
  return { estado: "INCOMPLETO", faltantes: faltantesReporte(campos) };
}
