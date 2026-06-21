/**
 * Máquina de estados estable del plan de recuperación (excepción documentada: los
 * estados técnicos del flujo del plan no son un catálogo configurable; las
 * etiquetas operativas de inducciones/tareas sí lo son). Transiciones permitidas:
 *   ABIERTO → EN_PROGRESO | CANCELADO
 *   EN_PROGRESO → CERRADO | CANCELADO
 * No se permite reabrir, cerrar ni cancelar desde estados incompatibles.
 */
export type EstadoPlan = "ABIERTO" | "EN_PROGRESO" | "CERRADO" | "CANCELADO";

const TRANSICIONES: Record<EstadoPlan, EstadoPlan[]> = {
  ABIERTO: ["EN_PROGRESO", "CANCELADO"],
  EN_PROGRESO: ["CERRADO", "CANCELADO"],
  CERRADO: [],
  CANCELADO: [],
};

export function puedeTransicionar(from: EstadoPlan, to: EstadoPlan): boolean {
  return TRANSICIONES[from]?.includes(to) ?? false;
}

/** Un plan es "vigente" (cuenta para la unicidad por diagnóstico) si está abierto o en progreso. */
export function esEstadoVigente(estado: EstadoPlan): boolean {
  return estado === "ABIERTO" || estado === "EN_PROGRESO";
}

export const ESTADO_PLAN_LABEL: Record<EstadoPlan, string> = {
  ABIERTO: "Abierto",
  EN_PROGRESO: "En progreso",
  CERRADO: "Cerrado",
  CANCELADO: "Cancelado",
};
