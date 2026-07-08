/**
 * Construcción PURA del historial de diagnósticos finalizados. Cada revisión se
 * compara con su base (`diagnosticoAnteriorId`; si falta, con la finalizada previa en
 * orden cronológico). Sin Prisma: testeable de forma aislada.
 */
import { compararDiagnostico, type DetalleActual, type Totales } from "@/modules/diagnosticos/comparacion";

export type RevisionFinalizada = {
  id: string;
  finalizadoAt: Date | null;
  porcentaje: number | null;
  nivelCode: string | null;
  nivelNombre: string | null;
  finalizadoPorUserId: string | null;
  diagnosticoAnteriorId: string | null;
  escala: { code: string; valor: number }[];
  detalles: DetalleActual[];
};

export type HistorialItem = {
  id: string;
  fecha: Date | null;
  autorNombre: string | null;
  porcentaje: number | null;
  nivelCode: string | null;
  nivelNombre: string | null;
  mejoras: number;
  retrocesos: number;
  sinCambios: number;
  nuevos: number;
  sinEvaluar: number;
  /** No tiene revisión anterior con la cual comparar. */
  esPrimero: boolean;
};

const TOTALES_CERO: Totales = { mejorados: 0, empeorados: 0, sinCambios: 0, nuevos: 0, sinEvaluar: 0 };

/**
 * Construye el historial (en el MISMO orden ascendente recibido) resolviendo la base
 * de cada revisión y resumiendo sus cambios. `autorNombre` resuelve el userId → nombre.
 */
export function construirHistorial(finalizadosAsc: RevisionFinalizada[], autorNombre: Map<string, string>): HistorialItem[] {
  const porId = new Map(finalizadosAsc.map((d) => [d.id, d]));
  return finalizadosAsc.map((d, idx) => {
    const base = d.diagnosticoAnteriorId ? porId.get(d.diagnosticoAnteriorId) : idx > 0 ? finalizadosAsc[idx - 1] : undefined;
    const valorPorNota = new Map(d.escala.map((e) => [e.code, e.valor]));
    const anteriorMap = new Map((base?.detalles ?? []).map((x) => [x.criterioCode, x.calificacionCode]));
    const t = base ? compararDiagnostico(d.detalles, anteriorMap, valorPorNota).totales : TOTALES_CERO;
    return {
      id: d.id,
      fecha: d.finalizadoAt,
      autorNombre: d.finalizadoPorUserId ? autorNombre.get(d.finalizadoPorUserId) ?? null : null,
      porcentaje: d.porcentaje,
      nivelCode: d.nivelCode,
      nivelNombre: d.nivelNombre,
      mejoras: t.mejorados,
      retrocesos: t.empeorados,
      sinCambios: t.sinCambios,
      nuevos: t.nuevos,
      sinEvaluar: t.sinEvaluar,
      esPrimero: !base,
    };
  });
}
