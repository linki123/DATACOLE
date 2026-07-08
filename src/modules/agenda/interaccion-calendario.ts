/**
 * Controlador PURO de la interacción del calendario (Día/Semana). Separa de forma
 * explícita los estados CLICK / DRAG / RESIZE / CREATE_RANGE para que un clic simple
 * sobre un evento NUNCA se interprete como arrastre o reprogramación. Sin DOM ni React:
 * testeable de forma aislada.
 */

/** Umbral mínimo (px) para distinguir un arrastre real de un clic. */
export const UMBRAL_DRAG_PX = 6;

export type OrigenInteraccion = "grid" | "evento-mover" | "evento-resize";
export type AccionSoltar = "ABRIR" | "REPROGRAMAR" | "REDIMENSIONAR" | "CREAR" | "NADA";

export function distanciaPuntero(dx: number, dy: number): number {
  return Math.hypot(dx, dy);
}

/** ¿El desplazamiento supera el umbral para considerarse arrastre (no clic)? */
export function superaUmbralDrag(dx: number, dy: number, umbral: number = UMBRAL_DRAG_PX): boolean {
  return distanciaPuntero(dx, dy) >= umbral;
}

/**
 * Decide la acción AL SOLTAR el puntero según el origen, si el evento es movible y si
 * el gesto superó el umbral de arrastre.
 *  - Un gesto sobre un evento que NO supera el umbral es SIEMPRE un clic (abre detalle).
 *  - Solo un arrastre real (supera umbral) sobre un evento movible reprograma/redimensiona.
 *  - En la cuadrícula (origen `grid`) un clic o un arrastre crea (rango/bloque por defecto).
 */
export function accionAlSoltar(params: { origen: OrigenInteraccion; movible: boolean; superoUmbral: boolean }): AccionSoltar {
  const { origen, movible, superoUmbral } = params;
  if (origen === "grid") return "CREAR";
  if (!superoUmbral) return "ABRIR";
  if (!movible) return "ABRIR";
  return origen === "evento-resize" ? "REDIMENSIONAR" : "REPROGRAMAR";
}

/** Nuevo minuto de inicio al mover, manteniendo el punto de agarre y dentro del rango visible. */
export function nuevoInicioAlMover(opts: {
  punteroMin: number;
  grabOffsetMin: number;
  durMin: number;
  horaInicioMin: number;
  horaFinMin: number;
}): number {
  const bruto = opts.punteroMin - opts.grabOffsetMin;
  const max = opts.horaFinMin - opts.durMin;
  return Math.max(opts.horaInicioMin, Math.min(max, bruto));
}
