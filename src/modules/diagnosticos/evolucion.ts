/**
 * Motor PURO de evolución del diagnóstico (sin Prisma/Auth). Evalúa criterio por
 * criterio: a partir del estado real de las inducciones vinculadas y las reglas
 * configurables, deriva la nota alcanzada. NUNCA degrada automáticamente: si la
 * condición que justificaba una nota desaparece, marca REVISION_REQUERIDA.
 */
export type CondicionesInduccion = {
  tareaIniciada: boolean;
  tareaCompleta: boolean;
  reunionRealizada: boolean;
  reporteCompleto: boolean;
  evidencia: boolean;
  conformidad: boolean;
};

export type ReglaEval = {
  notaCode: string;
  requiereTareaIniciada: boolean;
  requiereTareaCompleta: boolean;
  requiereReunionRealizada: boolean;
  requiereReporteCompleto: boolean;
  requiereEvidencia: boolean;
  requiereConformidad: boolean;
};

function reglaCumple(r: ReglaEval, c: CondicionesInduccion): boolean {
  return (
    (!r.requiereTareaIniciada || c.tareaIniciada) &&
    (!r.requiereTareaCompleta || c.tareaCompleta) &&
    (!r.requiereReunionRealizada || c.reunionRealizada) &&
    (!r.requiereReporteCompleto || c.reporteCompleto) &&
    (!r.requiereEvidencia || c.evidencia) &&
    (!r.requiereConformidad || c.conformidad)
  );
}

/** Nota más alta cuyas condiciones se cumplen para UNA inducción. null si ninguna. */
export function evaluarInduccion(reglas: ReglaEval[], cond: CondicionesInduccion, valorPorNota: Map<string, number>): { notaCode: string; valor: number } | null {
  let mejor: { notaCode: string; valor: number } | null = null;
  for (const r of reglas) {
    if (!reglaCumple(r, cond)) continue;
    const valor = valorPorNota.get(r.notaCode) ?? -1;
    if (!mejor || valor > mejor.valor) mejor = { notaCode: r.notaCode, valor };
  }
  return mejor;
}

export type ResolverInput = {
  notaInicialCode: string;
  valorInicial: number;
  notaVigenteCode: string;
  valorVigente: number;
  origenActual: "DIAGNOSTICO" | "AUTOMATICO" | "MANUAL";
  estadoActual: "VIGENTE" | "REVISION_REQUERIDA";
  /** Mejor nota ganada entre todas las inducciones vinculadas (o null si ninguna regla se cumple). */
  ganado: { notaCode: string; valor: number } | null;
};
export type ResolverOutput = {
  notaCode: string;
  valor: number;
  origen: "DIAGNOSTICO" | "AUTOMATICO" | "MANUAL";
  estado: "VIGENTE" | "REVISION_REQUERIDA";
  cambia: boolean;
  motivo: string | null;
};

/**
 * Aplica la regla de NO degradación. La automática solo sube desde la inicial:
 *  - ganado > vigente  → sube (AUTOMATICO, VIGENTE).
 *  - ganado = vigente  → estable (si estaba en revisión, se resuelve).
 *  - ganado < vigente  → AUTOMATICO ⇒ REVISION_REQUERIDA (no baja); MANUAL ⇒ se conserva.
 */
export function resolverNotaCriterio(input: ResolverInput): ResolverOutput {
  const ganadoValor = input.ganado && input.ganado.valor > input.valorInicial ? input.ganado.valor : input.valorInicial;
  const ganadoNota = input.ganado && input.ganado.valor > input.valorInicial ? input.ganado.notaCode : input.notaInicialCode;
  const sinCambio = (estado: "VIGENTE" | "REVISION_REQUERIDA"): ResolverOutput => ({ notaCode: input.notaVigenteCode, valor: input.valorVigente, origen: input.origenActual, estado, cambia: estado !== input.estadoActual, motivo: estado !== input.estadoActual ? "Condición restablecida" : null });

  if (ganadoValor > input.valorVigente) {
    return { notaCode: ganadoNota, valor: ganadoValor, origen: "AUTOMATICO", estado: "VIGENTE", cambia: true, motivo: `Avance de inducción: ${input.notaVigenteCode} → ${ganadoNota}` };
  }
  if (ganadoValor === input.valorVigente) {
    return sinCambio("VIGENTE"); // idempotente; resuelve revisión si la condición volvió
  }
  // ganado < vigente
  if (input.origenActual === "AUTOMATICO") {
    return { notaCode: input.notaVigenteCode, valor: input.valorVigente, origen: "AUTOMATICO", estado: "REVISION_REQUERIDA", cambia: input.estadoActual !== "REVISION_REQUERIDA", motivo: "Desapareció una condición que justificaba la nota automática" };
  }
  return sinCambio(input.estadoActual); // MANUAL/DIAGNOSTICO no se degradan automáticamente
}
