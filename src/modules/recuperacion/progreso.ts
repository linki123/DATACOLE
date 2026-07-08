import { round2 } from "@/modules/diagnosticos/calculo";

/**
 * Promedio ponderado (servidor). Devuelve 0 si no hay pesos positivos. Conservado por
 * compatibilidad; el progreso de la ruta ya NO usa avances ponderados, sino el conteo
 * de criterios completados (ver `porcentajeCriterios`).
 */
export function promedioPonderado(items: ReadonlyArray<{ valor: number; peso: number }>): number {
  const sumaPesos = items.reduce((s, i) => s + i.peso, 0);
  if (sumaPesos <= 0) return 0;
  const suma = items.reduce((s, i) => s + i.valor * i.peso, 0);
  return round2(suma / sumaPesos);
}

/**
 * Progreso por CRITERIOS: `completados / total × 100` (servidor). 0 si no hay criterios.
 * Es la única fórmula de avance de una inducción y de la ruta (no se escribe a mano).
 */
export function porcentajeCriterios(completados: number, total: number): number {
  if (total <= 0) return 0;
  return round2((completados / total) * 100);
}
