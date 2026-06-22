import { timingSafeEqual } from "node:crypto";

/**
 * Comparación de secretos en tiempo constante. Rechaza ausencia y compara longitud
 * antes de `timingSafeEqual` (que exige buffers de igual tamaño). No registra el
 * valor recibido ni revela qué parte falló.
 */
export function compararSecreto(recibido: string | null | undefined, esperado: string | undefined | null): boolean {
  if (!recibido || !esperado) return false;
  const a = Buffer.from(recibido, "utf8");
  const b = Buffer.from(esperado, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
