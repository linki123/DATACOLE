/**
 * Cálculo del SLA (PURO y testeable). El estado del SLA NO se persiste: se calcula
 * al consultar a partir del snapshot inmutable y las fechas reales. Tiempo corrido
 * (sin calendario laboral; ver pendiente documentado). Dos objetivos independientes:
 * primera respuesta y resolución.
 */

export type EstadoSla = "EN_PLAZO" | "PROXIMO_A_VENCER" | "VENCIDO" | "CUMPLIDO" | "INCUMPLIDO" | "NO_APLICA";

const HORA_MS = 3_600_000;

export type ResultadoSla = {
  estado: EstadoSla;
  fechaLimite: Date | null;
  horasRestantes: number | null;
};

/** Snapshot inmutable que el ticket guarda al crearse. */
export type SlaSnapshot = {
  policyCode: string;
  policyNombre: string;
  resolucionHoras: number;
  primeraRespuestaHoras: number | null;
  proximoAVencerHoras: number;
  prioridadCode: string | null;
  categoriaCode: string | null;
  fechaBaseISO: string;
};

/**
 * Estado de un objetivo SLA. `cancelado` o `objetivoHoras` nulo → NO_APLICA (nunca
 * se clasifica falsamente como cumplido).
 */
export function calcularObjetivoSla(input: {
  fechaBase: Date;
  objetivoHoras: number | null;
  proximoAVencerHoras: number;
  fechaCumplida: Date | null;
  ahora: Date;
  cancelado: boolean;
}): ResultadoSla {
  if (input.cancelado || input.objetivoHoras === null || input.objetivoHoras === undefined) {
    return { estado: "NO_APLICA", fechaLimite: null, horasRestantes: null };
  }
  const fechaLimite = new Date(input.fechaBase.getTime() + input.objetivoHoras * HORA_MS);

  if (input.fechaCumplida) {
    const estado: EstadoSla = input.fechaCumplida.getTime() <= fechaLimite.getTime() ? "CUMPLIDO" : "INCUMPLIDO";
    return { estado, fechaLimite, horasRestantes: null };
  }

  const restanteMs = fechaLimite.getTime() - input.ahora.getTime();
  const horasRestantes = restanteMs / HORA_MS;
  let estado: EstadoSla;
  if (input.ahora.getTime() > fechaLimite.getTime()) {
    estado = "VENCIDO";
  } else if (restanteMs <= input.proximoAVencerHoras * HORA_MS) {
    estado = "PROXIMO_A_VENCER";
  } else {
    estado = "EN_PLAZO";
  }
  return { estado, fechaLimite, horasRestantes };
}

// Severidad para derivar un estado general (el "peor" aplicable).
const SEVERIDAD: Record<EstadoSla, number> = {
  NO_APLICA: 0,
  CUMPLIDO: 1,
  EN_PLAZO: 2,
  PROXIMO_A_VENCER: 3,
  INCUMPLIDO: 4,
  VENCIDO: 5,
};

export function peorEstado(a: EstadoSla, b: EstadoSla): EstadoSla {
  return SEVERIDAD[a] >= SEVERIDAD[b] ? a : b;
}

export type EvaluacionSla = {
  primeraRespuesta: ResultadoSla;
  resolucion: ResultadoSla;
  general: EstadoSla;
};

/** Evalúa ambos objetivos a partir del snapshot y las fechas reales del ticket. */
export function evaluarTicketSla(input: {
  snapshot: SlaSnapshot;
  fechaPrimeraRespuesta: Date | null;
  fechaResolucion: Date | null;
  cancelado: boolean;
  ahora: Date;
}): EvaluacionSla {
  const fechaBase = new Date(input.snapshot.fechaBaseISO);
  const primeraRespuesta = calcularObjetivoSla({
    fechaBase,
    objetivoHoras: input.snapshot.primeraRespuestaHoras,
    proximoAVencerHoras: input.snapshot.proximoAVencerHoras,
    fechaCumplida: input.fechaPrimeraRespuesta,
    ahora: input.ahora,
    cancelado: input.cancelado,
  });
  const resolucion = calcularObjetivoSla({
    fechaBase,
    objetivoHoras: input.snapshot.resolucionHoras,
    proximoAVencerHoras: input.snapshot.proximoAVencerHoras,
    fechaCumplida: input.fechaResolucion,
    ahora: input.ahora,
    cancelado: input.cancelado,
  });
  return { primeraRespuesta, resolucion, general: peorEstado(primeraRespuesta.estado, resolucion.estado) };
}

// ---------- Resolución determinista de la política ----------

export type PoliticaAplicable = {
  id: string;
  code: string;
  nombre: string;
  categoriaId: string | null;
  prioridadId: string | null;
  resolucionHoras: number;
  primeraRespuestaHoras: number | null;
  proximoAVencerHoras: number;
};

export type ResolucionPolitica =
  | { ok: true; policy: PoliticaAplicable }
  | { ok: false; motivo: "NINGUNA" | "AMBIGUA" };

/**
 * Selección determinista por especificidad:
 *   1) categoría + prioridad exactas
 *   2) solo prioridad
 *   3) solo categoría
 *   4) general (sin categoría ni prioridad)
 * En cada nivel debe haber como máximo una política activa (la config lo garantiza);
 * si hay más de una en el nivel elegido, se considera ambigua.
 */
export function resolverPolitica(
  policies: ReadonlyArray<PoliticaAplicable>,
  key: { categoriaId: string | null; prioridadId: string | null },
): ResolucionPolitica {
  const niveles: ((p: PoliticaAplicable) => boolean)[] = [
    (p) => p.categoriaId === key.categoriaId && p.prioridadId === key.prioridadId && key.categoriaId !== null && key.prioridadId !== null,
    (p) => p.prioridadId === key.prioridadId && p.categoriaId === null && key.prioridadId !== null,
    (p) => p.categoriaId === key.categoriaId && p.prioridadId === null && key.categoriaId !== null,
    (p) => p.categoriaId === null && p.prioridadId === null,
  ];
  for (const coincide of niveles) {
    const matches = policies.filter(coincide);
    if (matches.length === 1) return { ok: true, policy: matches[0] };
    if (matches.length > 1) return { ok: false, motivo: "AMBIGUA" };
  }
  return { ok: false, motivo: "NINGUNA" };
}
