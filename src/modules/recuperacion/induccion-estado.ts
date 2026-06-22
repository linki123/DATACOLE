import type { Tono } from "@/lib/progress";

/**
 * Estado de una INDUCCIÓN del plan (consciente del reporte). NO cambia la fórmula
 * de progreso (sigue siendo el ponderado del servidor): solo deriva un estado a
 * partir del progreso + el reporte mínimo + la próxima fecha.
 *
 * Reglas (prototipo):
 *  - PENDIENTE: 0% y sin reporte.
 *  - EN_PROGRESO: 1–99% o con reporte (pero no completada/vencida).
 *  - COMPLETADA: 100% Y reporte mínimo válido (evidencia mínima).
 *  - VENCIDA: próxima fecha pasada y no completada.
 */
export type EstadoInduccion = "PENDIENTE" | "EN_PROGRESO" | "COMPLETADA" | "VENCIDA";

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

export function estadoInduccion(input: {
  progreso: number;
  reporte: ReporteMinimoCampos | null;
  proximaFecha: Date | null;
  ahora: Date;
}): EstadoInduccion {
  const completada = input.progreso >= 100 && reporteMinimoValido(input.reporte);
  if (completada) return "COMPLETADA";
  if (input.proximaFecha && input.proximaFecha.getTime() < input.ahora.getTime()) return "VENCIDA";
  if (input.progreso > 0 || input.reporte !== null) return "EN_PROGRESO";
  return "PENDIENTE";
}

export const ESTADO_INDUCCION_LABEL: Record<EstadoInduccion, string> = {
  PENDIENTE: "Pendiente",
  EN_PROGRESO: "En proceso",
  COMPLETADA: "Completada",
  VENCIDA: "Vencida",
};

export const ESTADO_INDUCCION_TONO: Record<EstadoInduccion, Tono> = {
  PENDIENTE: "gris",
  EN_PROGRESO: "ambar",
  COMPLETADA: "verde",
  VENCIDA: "rojo",
};
