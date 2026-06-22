/**
 * Tipos de alerta (códigos estables) + utilidades puras: etiqueta, clave de
 * idempotencia y derivación de enlace seguro mediante un mapa cerrado de rutas.
 */
export type TipoAlerta =
  | "TICKET_PRIMERA_RESPUESTA_PROXIMA"
  | "TICKET_PRIMERA_RESPUESTA_VENCIDA"
  | "TICKET_RESOLUCION_PROXIMA"
  | "TICKET_RESOLUCION_VENCIDA"
  | "TICKET_SIN_RESPONSABLE"
  | "REUNION_PROXIMA"
  | "SEGUIMIENTO_VENCIDO"
  | "ACUERDO_PROXIMO"
  | "ACUERDO_VENCIDO"
  | "TAREA_PROXIMA"
  | "TAREA_VENCIDA"
  | "PLAN_ATRASADO";

export const TIPOS_ALERTA: TipoAlerta[] = [
  "TICKET_PRIMERA_RESPUESTA_PROXIMA",
  "TICKET_PRIMERA_RESPUESTA_VENCIDA",
  "TICKET_RESOLUCION_PROXIMA",
  "TICKET_RESOLUCION_VENCIDA",
  "TICKET_SIN_RESPONSABLE",
  "REUNION_PROXIMA",
  "SEGUIMIENTO_VENCIDO",
  "ACUERDO_PROXIMO",
  "ACUERDO_VENCIDO",
  "TAREA_PROXIMA",
  "TAREA_VENCIDA",
  "PLAN_ATRASADO",
];

/** Tipos que usan una ventana previa (`anticipacionHoras`). */
export const TIPOS_CON_ANTICIPACION = new Set<TipoAlerta>([
  "TICKET_PRIMERA_RESPUESTA_PROXIMA",
  "TICKET_RESOLUCION_PROXIMA",
  "REUNION_PROXIMA",
  "ACUERDO_PROXIMO",
  "TAREA_PROXIMA",
]);

export const TIPO_ALERTA_LABEL: Record<TipoAlerta, string> = {
  TICKET_PRIMERA_RESPUESTA_PROXIMA: "Ticket: 1.ª respuesta por vencer",
  TICKET_PRIMERA_RESPUESTA_VENCIDA: "Ticket: 1.ª respuesta vencida",
  TICKET_RESOLUCION_PROXIMA: "Ticket: resolución por vencer",
  TICKET_RESOLUCION_VENCIDA: "Ticket: resolución vencida",
  TICKET_SIN_RESPONSABLE: "Ticket sin responsable",
  REUNION_PROXIMA: "Reunión próxima",
  SEGUIMIENTO_VENCIDO: "Seguimiento vencido",
  ACUERDO_PROXIMO: "Acuerdo por vencer",
  ACUERDO_VENCIDO: "Acuerdo vencido",
  TAREA_PROXIMA: "Tarea por vencer",
  TAREA_VENCIDA: "Tarea vencida",
  PLAN_ATRASADO: "Plan de recuperación atrasado",
};

/** Clave determinista (tipo + entidad + fecha relevante/versión de la condición). */
export function construirDedupeKey(tipo: TipoAlerta, entidadId: string, fechaRelevante: Date | null): string {
  return `${tipo}:${entidadId}:${fechaRelevante ? fechaRelevante.toISOString() : "NA"}`;
}

/**
 * Deriva el enlace permitido en servidor desde un mapa cerrado de rutas; nunca se
 * confía en una URL provista por el generador. Para acuerdo/tarea usa el id padre
 * del `metadata` y, si falta, cae a la ficha del colegio.
 */
export function enlaceDeAlerta(input: {
  entidadTipo: string;
  entidadId: string;
  colegioId: string | null;
  metadata: { reunionId?: string; planId?: string } | null;
}): string | null {
  const colegio = input.colegioId ? `/colegios/${input.colegioId}` : null;
  switch (input.entidadTipo) {
    case "TICKET":
      return `/tickets/${input.entidadId}`;
    case "REUNION":
      return `/reuniones/${input.entidadId}`;
    case "ACUERDO":
      return input.metadata?.reunionId ? `/reuniones/${input.metadata.reunionId}` : colegio;
    case "PLAN":
      return `/recuperacion/${input.entidadId}`;
    case "TAREA":
      return input.metadata?.planId ? `/recuperacion/${input.metadata.planId}` : colegio;
    case "COLEGIO":
      return colegio;
    default:
      return colegio;
  }
}
