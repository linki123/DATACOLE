import { round2 } from "@/modules/diagnosticos/calculo";

/**
 * Promedio ponderado (servidor). Devuelve 0 si no hay pesos positivos. Se usa para
 * el progreso de cada inducción (a partir del avance de sus tareas) y del plan
 * (a partir del progreso de sus inducciones). El cliente nunca envía el total.
 */
export function promedioPonderado(items: ReadonlyArray<{ valor: number; peso: number }>): number {
  const sumaPesos = items.reduce((s, i) => s + i.peso, 0);
  if (sumaPesos <= 0) return 0;
  const suma = items.reduce((s, i) => s + i.valor * i.peso, 0);
  return round2(suma / sumaPesos);
}
