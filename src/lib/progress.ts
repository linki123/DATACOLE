/**
 * Lógica PURA de estado de progreso (Fase visual). El porcentaje SIEMPRE proviene
 * del servidor; aquí solo se clasifica para presentación. Umbrales (inducciones/tareas):
 *  - 0%: gris — No iniciada
 *  - 1–49%: rojo — Avance bajo
 *  - 50–99%: ámbar — En progreso
 *  - 100%: verde — Completada
 *  - vencida (próxima fecha pasada y < 100%): rojo — Vencida (precede a las demás)
 *  - `null`: sin instancia — No agregada (gris)
 */
export type ProgresoEstado = "no_agregada" | "no_iniciada" | "avance_bajo" | "en_progreso" | "completada" | "vencida";

export function estadoProgreso(progreso: number | null, opts?: { vencida?: boolean }): ProgresoEstado {
  if (progreso === null) return "no_agregada";
  if (opts?.vencida && progreso < 100) return "vencida";
  if (progreso >= 100) return "completada";
  if (progreso <= 0) return "no_iniciada";
  if (progreso < 50) return "avance_bajo";
  return "en_progreso";
}

export const PROGRESO_LABEL: Record<ProgresoEstado, string> = {
  no_agregada: "No agregada",
  no_iniciada: "No iniciada",
  avance_bajo: "Avance bajo",
  en_progreso: "En progreso",
  completada: "Completada",
  vencida: "Vencida",
};

/** Tonos semánticos compartidos por toda la interfaz. */
export type Tono = "gris" | "rojo" | "ambar" | "verde" | "azul";

export const PROGRESO_TONO: Record<ProgresoEstado, Tono> = {
  no_agregada: "gris",
  no_iniciada: "gris",
  avance_bajo: "rojo",
  en_progreso: "ambar",
  completada: "verde",
  vencida: "rojo",
};
