/**
 * Cálculo del diagnóstico y validación de rangos de salud.
 *
 * Funciones PURAS (sin Prisma ni Auth.js) para poder probarlas de forma aislada
 * y reutilizarlas en el servidor. El cálculo ponderado nunca se delega al cliente
 * (ver requisitos Fase 4 §2). Toda la aritmética de porcentajes se realiza con dos
 * decimales y, para los rangos, en "céntimos" enteros para evitar errores de coma
 * flotante en los límites (89.99 / 90.00, etc.).
 */

export type EscalaItem = { code: string; etiqueta: string; valor: number; orden: number };
export type RangoItem = { code: string; nombre: string; min: number; max: number; orden: number };

/** Redondeo consistente a dos decimales. */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function toCents(n: number): number {
  return Math.round(n * 100);
}

/** Valor máximo de la escala activa (no se hardcodea en 4). */
export function valorMaximoEscala(escala: ReadonlyArray<{ valor: number }>): number {
  return escala.reduce((max, e) => (e.valor > max ? e.valor : max), 0);
}

export type DetalleCalculo = { pesoCriterio: number; valorCalificacion: number };

export type ResultadoCalculo = {
  puntajeObtenido: number;
  puntajeMaximo: number;
  porcentaje: number;
  /** Aporte ponderado de cada criterio, en el mismo orden recibido. */
  aportes: number[];
};

/**
 * Cálculo ponderado (servidor):
 *   aporte_i  = (valor_i / valorMax) * peso_i
 *   porcentaje = (Σ aporte_i / Σ peso_i) * 100
 * El `valorMax` proviene de la escala activa del diagnóstico, no de una constante.
 */
export function calcularResultado(detalles: ReadonlyArray<DetalleCalculo>, valorMax: number): ResultadoCalculo {
  if (valorMax <= 0) {
    throw new Error("La escala de calificaciones no tiene un valor máximo positivo.");
  }
  const sumaPesos = detalles.reduce((s, d) => s + d.pesoCriterio, 0);
  if (sumaPesos <= 0) {
    throw new Error("La suma de pesos de los criterios debe ser positiva.");
  }
  const aportes = detalles.map((d) => (d.valorCalificacion / valorMax) * d.pesoCriterio);
  const sumaAportes = aportes.reduce((s, a) => s + a, 0);
  const porcentaje = round2((sumaAportes / sumaPesos) * 100);
  const puntajeObtenido = round2(detalles.reduce((s, d) => s + d.valorCalificacion * d.pesoCriterio, 0));
  const puntajeMaximo = round2(valorMax * sumaPesos);
  return { puntajeObtenido, puntajeMaximo, porcentaje, aportes: aportes.map(round2) };
}

export type ValidacionRangos = { ok: true } | { ok: false; error: string };

/**
 * Valida que el conjunto de rangos cubra [0, 100] de forma continua, sin huecos
 * ni solapes, con exactamente un rango aplicable a cada porcentaje (pasos de 0.01).
 */
export function validarRangos(rangos: ReadonlyArray<{ min: number; max: number }>): ValidacionRangos {
  if (rangos.length === 0) {
    return { ok: false, error: "Debe existir al menos un rango activo." };
  }
  for (const r of rangos) {
    const a = toCents(r.min);
    const b = toCents(r.max);
    if (a < 0 || b > 10_000) {
      return { ok: false, error: "Los rangos deben estar entre 0.00 y 100.00." };
    }
    if (a > b) {
      return { ok: false, error: "El mínimo de un rango no puede superar su máximo." };
    }
  }
  const sorted = [...rangos].sort((x, y) => toCents(x.min) - toCents(y.min));
  if (toCents(sorted[0].min) !== 0) {
    return { ok: false, error: "El primer rango debe iniciar en 0.00." };
  }
  if (toCents(sorted[sorted.length - 1].max) !== 10_000) {
    return { ok: false, error: "El último rango debe terminar en 100.00." };
  }
  for (let i = 1; i < sorted.length; i++) {
    const prevMax = toCents(sorted[i - 1].max);
    const curMin = toCents(sorted[i].min);
    if (curMin <= prevMax) {
      return { ok: false, error: "Los rangos no pueden solaparse." };
    }
    if (curMin !== prevMax + 1) {
      return { ok: false, error: "Los rangos no pueden dejar huecos (usa pasos de 0.01)." };
    }
  }
  return { ok: true };
}

/**
 * Determina el rango aplicable a un porcentaje (redondeado a dos decimales).
 * Devuelve `undefined` si ningún rango aplica (configuración incompleta).
 */
export function nivelParaPorcentaje(porcentaje: number, rangos: ReadonlyArray<RangoItem>): RangoItem | undefined {
  const p = toCents(round2(porcentaje));
  return rangos.find((r) => toCents(r.min) <= p && p <= toCents(r.max));
}
