import { trustProxyHeaders } from "@/lib/env";

/**
 * Obtención centralizada de la IP del cliente (Fase 10).
 *
 * Por defecto NO se confía en `x-forwarded-for` (es falsificable). Solo se leen
 * los encabezados de proxy cuando `TRUST_PROXY_HEADERS=true`, es decir, cuando la
 * app está detrás de un proxy inverso de confianza que los fija. En cualquier otro
 * caso se devuelve `"unknown"` (un único bucket): el rate limit sigue acotando el
 * abuso global aunque de forma más gruesa.
 *
 * Documentar en el despliegue qué proxy fija `x-forwarded-for` antes de activar
 * `TRUST_PROXY_HEADERS`.
 */
export function getClientIp(headers: Headers): string {
  if (trustProxyHeaders()) {
    const xff = headers.get("x-forwarded-for");
    if (xff) {
      const first = xff.split(",")[0]?.trim();
      if (first) return first;
    }
    const real = headers.get("x-real-ip");
    if (real?.trim()) return real.trim();
  }
  return "unknown";
}
