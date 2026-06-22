import { getClientIp } from "@/lib/request-ip";
import { consume, type RateRule } from "@/modules/rate-limit/services/rate-limit-service";

/**
 * Aplica rate limiting a un Route Handler. Devuelve una respuesta 429 con
 * `Retry-After` si se excede el límite, o `null` si la solicitud puede continuar.
 */
export async function enforceRateLimit(req: Request, rule: RateRule, identifier?: string): Promise<Response | null> {
  const key = identifier ?? getClientIp(req.headers);
  const r = await consume(rule, key);
  if (r.allowed) return null;
  return Response.json(
    { error: "Demasiadas solicitudes. Inténtalo más tarde." },
    { status: 429, headers: { "Retry-After": String(r.retryAfterSeconds) } },
  );
}
