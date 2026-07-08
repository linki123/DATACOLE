/**
 * Tipos de alerta (códigos estables) + utilidades puras: etiqueta, clave de
 * idempotencia y derivación de enlace seguro mediante un mapa cerrado de rutas.
 */
export type TipoAlerta =
  | "REUNION_PROXIMA"
  | "SEGUIMIENTO_VENCIDO"
  | "ACUERDO_PROXIMO"
  | "ACUERDO_VENCIDO"
  | "PLAN_ATRASADO"
  | "USO_BAJO"
  | "USO_REDUCCION";

export const TIPOS_ALERTA: TipoAlerta[] = [
  "REUNION_PROXIMA",
  "SEGUIMIENTO_VENCIDO",
  "ACUERDO_PROXIMO",
  "ACUERDO_VENCIDO",
  "PLAN_ATRASADO",
  "USO_BAJO",
  "USO_REDUCCION",
];

/** Tipos que usan una ventana previa (`anticipacionHoras`). */
export const TIPOS_CON_ANTICIPACION = new Set<TipoAlerta>([
  "REUNION_PROXIMA",
  "ACUERDO_PROXIMO",
]);

export const TIPO_ALERTA_LABEL: Record<TipoAlerta, string> = {
  REUNION_PROXIMA: "Reunión próxima",
  SEGUIMIENTO_VENCIDO: "Seguimiento vencido",
  ACUERDO_PROXIMO: "Acuerdo por vencer",
  ACUERDO_VENCIDO: "Acuerdo vencido",
  PLAN_ATRASADO: "Ruta de inducciones atrasada",
  USO_BAJO: "Bajo uso de módulo",
  USO_REDUCCION: "Reducción de uso de módulo",
};

/** Clave determinista (tipo + entidad + fecha relevante/versión de la condición). */
export function construirDedupeKey(tipo: TipoAlerta, entidadId: string, fechaRelevante: Date | null): string {
  return `${tipo}:${entidadId}:${fechaRelevante ? fechaRelevante.toISOString() : "NA"}`;
}

/**
 * Deriva el enlace permitido en servidor desde un mapa cerrado de rutas; nunca se
 * confía en una URL provista por el generador. Para acuerdo usa el id padre del
 * `metadata` y, si falta, cae a la ficha del colegio.
 */
export function enlaceDeAlerta(input: {
  entidadTipo: string;
  entidadId: string;
  colegioId: string | null;
  metadata: { reunionId?: string; planId?: string } | null;
}): string | null {
  const colegio = input.colegioId ? `/colegios/${input.colegioId}` : null;
  switch (input.entidadTipo) {
    case "REUNION":
      return `/reuniones/${input.entidadId}`;
    case "ACUERDO":
      return input.metadata?.reunionId ? `/reuniones/${input.metadata.reunionId}` : colegio;
    case "PLAN":
      return `/recuperacion/${input.entidadId}`;
    case "COLEGIO":
      return colegio;
    case "USO_MODULO":
      return `/uso-modulos/${input.entidadId}`;
    default:
      return colegio;
  }
}
