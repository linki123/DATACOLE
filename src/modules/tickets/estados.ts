/**
 * Máquina de estados del ticket (estable; excepción documentada). Validada en
 * servidor con actualización condicional. Referencia:
 *   ABIERTO → ASIGNADO → EN_PROGRESO → RESUELTO → CERRADO
 *   CANCELADO desde ABIERTO/ASIGNADO/EN_PROGRESO
 *   RESUELTO → EN_PROGRESO (reapertura explícita y auditada)
 * CERRADO y CANCELADO son terminales.
 */
export type EstadoTicket = "ABIERTO" | "ASIGNADO" | "EN_PROGRESO" | "RESUELTO" | "CERRADO" | "CANCELADO";

const TRANSICIONES: Record<EstadoTicket, EstadoTicket[]> = {
  ABIERTO: ["ASIGNADO", "CANCELADO"],
  ASIGNADO: ["EN_PROGRESO", "CANCELADO"],
  EN_PROGRESO: ["RESUELTO", "CANCELADO"],
  RESUELTO: ["CERRADO", "EN_PROGRESO"],
  CERRADO: [],
  CANCELADO: [],
};

export function puedeTransicionar(from: EstadoTicket, to: EstadoTicket): boolean {
  return TRANSICIONES[from]?.includes(to) ?? false;
}

export function esTerminal(estado: EstadoTicket): boolean {
  return estado === "CERRADO" || estado === "CANCELADO";
}

export const ESTADO_TICKET_LABEL: Record<EstadoTicket, string> = {
  ABIERTO: "Abierto",
  ASIGNADO: "Asignado",
  EN_PROGRESO: "En progreso",
  RESUELTO: "Resuelto",
  CERRADO: "Cerrado",
  CANCELADO: "Cancelado",
};
