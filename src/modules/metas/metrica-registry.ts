import type { MetaTipoMedicion } from "@/generated/prisma/client";
import * as m from "@/modules/metas/repositories/metrica-repository";
import type { MetricaCtx } from "@/modules/metas/repositories/metrica-repository";
import { contarEntregablesEnPeriodo } from "@/modules/entregables/repositories/entregable-repository";

/**
 * Registro CERRADO de métricas. Cada código mapea a un resolver puro que calcula el
 * resultado desde registros operativos reales. Las fuentes aún no construidas
 * devuelven `null` → la meta se muestra `SIN_DATOS` (NUNCA datos ficticios ni
 * contadores manuales, §18). La interfaz solo puede elegir códigos de este registro.
 */
export type MetricaResolver = (ctx: MetricaCtx) => Promise<number | null>;

export type MetricaDef = {
  code: string;
  label: string;
  tipoSugerido: MetaTipoMedicion;
  unidad: string;
  disponible: boolean; // false = fuente en construcción (SIN_DATOS)
  resolver: MetricaResolver;
};

const VENTANA_SIN_CONTACTO_DEFAULT = 7; // días (configurable a futuro, §15)

const defs: MetricaDef[] = [
  { code: "REUNIONES_AGENDADAS", label: "Reuniones agendadas", tipoSugerido: "CANTIDAD", unidad: "reuniones", disponible: true, resolver: m.reunionesAgendadas },
  { code: "REVISIONES_COLEGIOS_DIARIO", label: "Revisiones a colegios", tipoSugerido: "CANTIDAD", unidad: "colegios", disponible: true, resolver: m.revisionesColegios },
  { code: "REUNIONES_CONFIRMADAS", label: "Reuniones confirmadas", tipoSugerido: "CANTIDAD", unidad: "reuniones", disponible: true, resolver: (c) => m.reunionesPorEstado(c, "CONFIRMADA") },
  { code: "REUNIONES_CANCELADAS", label: "Reuniones canceladas", tipoSugerido: "INDICADOR", unidad: "reuniones", disponible: true, resolver: (c) => m.reunionesPorEstado(c, "CANCELADA") },
  { code: "REUNIONES_REPROGRAMADAS", label: "Reuniones reprogramadas", tipoSugerido: "INDICADOR", unidad: "reuniones", disponible: true, resolver: m.reprogramaciones },
  { code: "CUENTAS_ASESORADAS", label: "Cuentas asesoradas", tipoSugerido: "CANTIDAD", unidad: "colegios", disponible: true, resolver: m.cuentasAsesoradas },
  { code: "CUENTAS_CRITICAS", label: "Cuentas críticas", tipoSugerido: "INDICADOR", unidad: "colegios", disponible: true, resolver: m.cuentasCriticas },
  { code: "CUENTAS_SIN_CONTACTO", label: "Cuentas sin contacto", tipoSugerido: "INDICADOR", unidad: "colegios", disponible: true, resolver: (c) => m.cuentasSinContacto(c, VENTANA_SIN_CONTACTO_DEFAULT) },
  // Entregables (M18) — fuente real activa.
  { code: "VIDEOS_ENTREGADOS", label: "Videos tutoriales", tipoSugerido: "ENTREGABLE", unidad: "videos", disponible: true, resolver: (c) => contarEntregablesEnPeriodo(c.db, { tipo: "VIDEO", autorUserId: c.userId, inicio: c.rango.inicio, fin: c.rango.fin }) },
  { code: "MANUALES_ENTREGADOS", label: "Manuales / guías", tipoSugerido: "ENTREGABLE", unidad: "manuales", disponible: true, resolver: (c) => contarEntregablesEnPeriodo(c.db, { tipo: "MANUAL", autorUserId: c.userId, inicio: c.rango.inicio, fin: c.rango.fin }) },
  // Fuentes en construcción (módulos operativos pendientes): SIN_DATOS hasta habilitarse.
  // Uso de módulos (M20) — fuente real UsoModuloPeriodo (mensual); SIN_DATOS si no hay registros.
  { code: "MODULOS_MAS_USADOS", label: "Módulos más usados (operaciones)", tipoSugerido: "INDICADOR", unidad: "operaciones", disponible: true, resolver: m.usoOperacionesTotales },
  { code: "MODULOS_MENOR_ADOPCION", label: "Módulos con menor adopción", tipoSugerido: "INDICADOR", unidad: "módulos", disponible: true, resolver: m.usoMenorAdopcion },
  { code: "INCREMENTO_USO_MODULOS", label: "Incremento de uso", tipoSugerido: "INDICADOR", unidad: "cuentas", disponible: true, resolver: m.usoIncremento },
  { code: "REDUCCION_USO_MODULOS", label: "Reducción de uso", tipoSugerido: "INDICADOR", unidad: "cuentas", disponible: true, resolver: m.usoReduccion },
  { code: "CUENTAS_BAJO_USO", label: "Cuentas con bajo uso", tipoSugerido: "INDICADOR", unidad: "colegios", disponible: true, resolver: m.cuentasBajoUso },
  { code: "USO_MODULOS", label: "Uso/adopción de módulos", tipoSugerido: "INDICADOR", unidad: "operaciones", disponible: true, resolver: m.usoOperacionesTotales },
];

export const METRICAS: Record<string, MetricaDef> = Object.fromEntries(defs.map((d) => [d.code, d]));

export function resolverMetrica(code: string): MetricaDef | null {
  return METRICAS[code] ?? null;
}

export function metricaCodes(): string[] {
  return defs.map((d) => d.code);
}

/** Catálogo para la interfaz de configuración (no expone resolvers). */
export function catalogoMetricas(): Array<Pick<MetricaDef, "code" | "label" | "tipoSugerido" | "unidad" | "disponible">> {
  return defs.map(({ code, label, tipoSugerido, unidad, disponible }) => ({ code, label, tipoSugerido, unidad, disponible }));
}
