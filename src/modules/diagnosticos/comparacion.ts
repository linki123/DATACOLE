/**
 * Comparación PURA entre el diagnóstico actual y su base (anterior). Por criterio
 * deriva mejoró/empeoró/sin cambios; agrega por módulo y totales. Sin Prisma.
 */
export type EstadoComparacion = "MEJORO" | "EMPEORO" | "SIN_CAMBIOS" | "NUEVO" | "SIN_EVALUAR";

export type DetalleActual = { criterioCode: string; criterioNombre: string; moduloCode: string; moduloNombre: string; calificacionCode: string | null };
export type CriterioComparado = {
  criterioCode: string; criterioNombre: string; moduloCode: string; moduloNombre: string;
  notaAnterior: string | null; notaActual: string | null; valorAnterior: number | null; valorActual: number | null;
  diff: number | null; estado: EstadoComparacion;
};
export type ModuloComparado = { code: string; nombre: string; criterios: CriterioComparado[]; mejoras: number; retrocesos: number; sinCambios: number; pendientes: number };
export type Totales = { mejorados: number; empeorados: number; sinCambios: number; nuevos: number; sinEvaluar: number };

function estadoDe(notaAnterior: string | null, notaActual: string | null, diff: number | null): EstadoComparacion {
  if (notaActual === null) return "SIN_EVALUAR";
  if (notaAnterior === null) return "NUEVO";
  if (diff === null) return "SIN_CAMBIOS";
  if (diff > 0) return "MEJORO";
  if (diff < 0) return "EMPEORO";
  return "SIN_CAMBIOS";
}

export function compararDiagnostico(
  actuales: DetalleActual[],
  anteriorPorCriterio: Map<string, string | null>,
  valorPorNota: Map<string, number>,
): { criterios: CriterioComparado[]; modulos: ModuloComparado[]; totales: Totales } {
  const criterios: CriterioComparado[] = actuales.map((d) => {
    const notaAnterior = anteriorPorCriterio.has(d.criterioCode) ? anteriorPorCriterio.get(d.criterioCode) ?? null : null;
    const esNuevo = !anteriorPorCriterio.has(d.criterioCode);
    const valorActual = d.calificacionCode ? valorPorNota.get(d.calificacionCode) ?? null : null;
    const valorAnterior = notaAnterior ? valorPorNota.get(notaAnterior) ?? null : null;
    const diff = valorActual !== null && valorAnterior !== null ? valorActual - valorAnterior : null;
    return {
      criterioCode: d.criterioCode, criterioNombre: d.criterioNombre, moduloCode: d.moduloCode, moduloNombre: d.moduloNombre,
      notaAnterior: esNuevo ? null : notaAnterior, notaActual: d.calificacionCode, valorAnterior: esNuevo ? null : valorAnterior, valorActual,
      diff: esNuevo ? null : diff, estado: esNuevo ? estadoDe(null, d.calificacionCode, null) : estadoDe(notaAnterior, d.calificacionCode, diff),
    };
  });

  const porModulo = new Map<string, ModuloComparado>();
  for (const c of criterios) {
    const m = porModulo.get(c.moduloCode) ?? { code: c.moduloCode, nombre: c.moduloNombre, criterios: [], mejoras: 0, retrocesos: 0, sinCambios: 0, pendientes: 0 };
    m.criterios.push(c);
    if (c.estado === "MEJORO") m.mejoras++;
    else if (c.estado === "EMPEORO") m.retrocesos++;
    else if (c.estado === "SIN_CAMBIOS") m.sinCambios++;
    else m.pendientes++; // NUEVO o SIN_EVALUAR
    porModulo.set(c.moduloCode, m);
  }

  const totales: Totales = {
    mejorados: criterios.filter((c) => c.estado === "MEJORO").length,
    empeorados: criterios.filter((c) => c.estado === "EMPEORO").length,
    sinCambios: criterios.filter((c) => c.estado === "SIN_CAMBIOS").length,
    nuevos: criterios.filter((c) => c.estado === "NUEVO").length,
    sinEvaluar: criterios.filter((c) => c.estado === "SIN_EVALUAR").length,
  };
  return { criterios, modulos: [...porModulo.values()], totales };
}
