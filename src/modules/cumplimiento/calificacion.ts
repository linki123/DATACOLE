/**
 * Calificación PURA del cumplimiento diario de reuniones realizadas.
 * Sin máximo ni penalización por superar el objetivo (a más realizadas, sigue BUENO).
 *  - realizadas >= umbral → BUENO
 *  - 1 .. umbral-1        → EN_PROGRESO
 *  - 0                    → REQUIERE_ATENCION
 */
export type EstadoCumplimiento = "BUENO" | "EN_PROGRESO" | "REQUIERE_ATENCION";

export function calificarCumplimiento(realizadas: number, umbral: number): EstadoCumplimiento {
  const minimo = Math.max(1, Math.trunc(umbral));
  if (realizadas >= minimo) return "BUENO";
  if (realizadas >= 1) return "EN_PROGRESO";
  return "REQUIERE_ATENCION";
}

export const ETIQUETA_CUMPLIMIENTO: Record<EstadoCumplimiento, string> = {
  BUENO: "Bueno",
  EN_PROGRESO: "En progreso",
  REQUIERE_ATENCION: "Requiere atención",
};
