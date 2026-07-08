import type { EstadoMeta, MetaTipoMedicion } from "@/generated/prisma/client";

/**
 * Evaluación PURA del cumplimiento de una meta. Reglas de negocio aprobadas:
 *  - El porcentaje NO se limita a 100% (puede mostrar 120%).
 *  - Rango: < min → no cumplida; [min, max] → cumplida; > max → cumplida (excedente
 *    informativo, sin penalizar salvo regla).
 *  - INDICADOR sin objetivo → NO_APLICA (informativo).
 *  - Sin datos / sin resolver → SIN_DATOS.
 *  - `noAplica` (p. ej. fin de semana en meta diaria) → NO_APLICA.
 */
export type EvalInput = {
  tipo: MetaTipoMedicion;
  alcanzado: number | null; // null = sin datos
  min?: number | null;
  objetivo?: number | null;
  max?: number | null;
  periodoCerrado: boolean; // true al consolidar; en vivo es false
  noAplica?: boolean;
  /** Umbral (0..1) bajo el cual, en periodo abierto, se marca EN_RIESGO. */
  riesgoUmbral?: number;
};

export type EvalResult = {
  porcentaje: number | null; // null cuando no aplica/sin datos
  diferencia: number | null;
  estado: EstadoMeta;
};

function redondear(n: number): number {
  return Math.round(n * 100) / 100;
}

export function evaluarMeta(input: EvalInput): EvalResult {
  const { tipo, alcanzado, min, objetivo, max, periodoCerrado } = input;
  const riesgoUmbral = input.riesgoUmbral ?? 0.5;

  if (input.noAplica) return { porcentaje: null, diferencia: null, estado: "NO_APLICA" };
  if (alcanzado === null || alcanzado === undefined) return { porcentaje: null, diferencia: null, estado: "SIN_DATOS" };

  // INDICADOR sin objetivo: informativo, no se evalúa cumplimiento.
  if (tipo === "INDICADOR" && (objetivo === null || objetivo === undefined) && (min === null || min === undefined)) {
    return { porcentaje: null, diferencia: null, estado: "NO_APLICA" };
  }

  // Estado para metas con objetivo "a alcanzar" (cantidad/%/booleano/entregable).
  const estadoPorObjetivo = (pct: number): EstadoMeta => {
    if (pct >= 100) return "CUMPLIDA";
    if (periodoCerrado) return "NO_CUMPLIDA";
    return pct < riesgoUmbral * 100 ? "EN_RIESGO" : "EN_PROGRESO";
  };

  if (tipo === "RANGO") {
    const lo = min ?? objetivo ?? 0;
    const hi = max ?? null;
    // Base del porcentaje: objetivo si existe, si no el mínimo.
    const base = objetivo ?? min ?? 0;
    const porcentaje = base > 0 ? redondear((alcanzado / base) * 100) : null;
    if (alcanzado < lo) {
      const estado: EstadoMeta = periodoCerrado ? "NO_CUMPLIDA" : alcanzado < lo * riesgoUmbral ? "EN_RIESGO" : "EN_PROGRESO";
      return { porcentaje, diferencia: redondear(alcanzado - lo), estado }; // negativo: falta para el mínimo
    }
    if (hi !== null && alcanzado > hi) {
      return { porcentaje, diferencia: redondear(alcanzado - hi), estado: "CUMPLIDA" }; // excedente informativo
    }
    return { porcentaje, diferencia: 0, estado: "CUMPLIDA" }; // dentro del rango
  }

  // CANTIDAD / PORCENTAJE / CUMPLIMIENTO_BOOLEANO / ENTREGABLE
  const obj = objetivo ?? min ?? null;
  if (obj === null || obj <= 0) {
    // Sin objetivo definido: informativo.
    return { porcentaje: null, diferencia: null, estado: "NO_APLICA" };
  }
  const porcentaje = redondear((alcanzado / obj) * 100);
  return { porcentaje, diferencia: redondear(alcanzado - obj), estado: estadoPorObjetivo(porcentaje) };
}
