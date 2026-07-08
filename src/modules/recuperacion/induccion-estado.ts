import type { Tono } from "@/lib/progress";

/**
 * Estado de una INDUCCIÓN del plan, DERIVADO de sus criterios (checklist):
 *  - PENDIENTE: 0 criterios completados.
 *  - EN_PROGRESO: algunos criterios completados (no todos).
 *  - COMPLETADA: todos los criterios completados (con al menos uno).
 * No depende de reportes, fechas ni avances manuales. Nunca se escribe a mano.
 */
export type EstadoInduccion = "PENDIENTE" | "EN_PROGRESO" | "COMPLETADA";

export function estadoInduccion(input: { completados: number; total: number }): EstadoInduccion {
  if (input.total > 0 && input.completados >= input.total) return "COMPLETADA";
  if (input.completados > 0) return "EN_PROGRESO";
  return "PENDIENTE";
}

export const ESTADO_INDUCCION_LABEL: Record<EstadoInduccion, string> = {
  PENDIENTE: "Pendiente",
  EN_PROGRESO: "En proceso",
  COMPLETADA: "Completada",
};

export const ESTADO_INDUCCION_TONO: Record<EstadoInduccion, Tono> = {
  PENDIENTE: "gris",
  EN_PROGRESO: "ambar",
  COMPLETADA: "verde",
};

// ---------------------------------------------------------------------------
// Reporte de inducción (flujo reunión → reporte → evolución del diagnóstico).
// Es INDEPENDIENTE de la checklist de criterios; valida la evidencia mínima del
// cierre de una inducción y alimenta `reporte-estado.ts`.
// ---------------------------------------------------------------------------

/** Campos del reporte necesarios para validar la evidencia mínima. */
export type ReporteMinimoCampos = {
  responsableUserId: string | null;
  registroHelpdesk: string | null;
  capturaUrl: string | null;
  grabacionUrl: string | null;
  acuerdosCierre: string | null;
  proximaAccion: string | null;
  proximaFecha: Date | null;
};

function lleno(v: string | null | undefined): boolean {
  return Boolean(v && v.trim().length > 0);
}

/**
 * Evidencia mínima requerida por el negocio: responsable, registro Helpdesk,
 * acuerdos de cierre, próxima acción, próxima fecha y AL MENOS una de captura o
 * grabación.
 */
export function reporteMinimoValido(r: ReporteMinimoCampos | null | undefined): boolean {
  if (!r) return false;
  return (
    lleno(r.responsableUserId) &&
    lleno(r.registroHelpdesk) &&
    (lleno(r.capturaUrl) || lleno(r.grabacionUrl)) &&
    lleno(r.acuerdosCierre) &&
    lleno(r.proximaAccion) &&
    r.proximaFecha !== null
  );
}
