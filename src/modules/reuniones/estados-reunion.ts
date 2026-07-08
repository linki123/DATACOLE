import type { EstadoReunion } from "@/generated/prisma/client";

/**
 * Máquina de estados de reuniones (M17). Reglas aprobadas:
 *  - PROGRAMADA → CONFIRMADA | REPROGRAMADA(*) | CANCELADA | REALIZADA
 *  - CONFIRMADA → REALIZADA | REPROGRAMADA(*) | CANCELADA
 *  - REPROGRAMADA vuelve al flujo programado (se modela volviendo a PROGRAMADA con la
 *    nueva fecha); se conserva el historial en ReunionReprogramacion.
 *  - CANCELADA y REALIZADA son terminales (no se realizan/reprograman por vía normal).
 * Reprogramar no es una transición de estado terminal: se trata como acción aparte
 * (ver `puedeReprogramar`) que deja la reunión PROGRAMADA con nueva fecha.
 */
const TRANSICIONES: Record<EstadoReunion, EstadoReunion[]> = {
  PROGRAMADA: ["CONFIRMADA", "CANCELADA", "REALIZADA"],
  CONFIRMADA: ["REALIZADA", "CANCELADA"],
  REPROGRAMADA: ["CONFIRMADA", "CANCELADA", "REALIZADA"],
  CANCELADA: [],
  REALIZADA: [],
};

export function puedeTransicionarReunion(from: EstadoReunion, to: EstadoReunion): boolean {
  return TRANSICIONES[from]?.includes(to) ?? false;
}

/** Reprogramar es válido mientras la reunión no esté realizada ni cancelada. */
export function puedeReprogramar(estado: EstadoReunion): boolean {
  return estado === "PROGRAMADA" || estado === "CONFIRMADA" || estado === "REPROGRAMADA";
}

/** Estados desde los que se puede CONFIRMAR. */
export function puedeConfirmar(estado: EstadoReunion): boolean {
  return estado === "PROGRAMADA" || estado === "REPROGRAMADA";
}

export const ESTADO_REUNION_LABEL: Record<EstadoReunion, string> = {
  PROGRAMADA: "Programada",
  CONFIRMADA: "Confirmada",
  REALIZADA: "Realizada",
  CANCELADA: "Cancelada",
  REPROGRAMADA: "Reprogramada",
};
