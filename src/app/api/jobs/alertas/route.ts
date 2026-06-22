import { compararSecreto } from "@/lib/secret";
import { enforceRateLimit } from "@/lib/rate-limit-http";
import { RATE_RULES } from "@/modules/rate-limit/services/rate-limit-service";
import { jobsEndpointEnabled } from "@/lib/env";
import { ejecutarJobAlertas } from "@/modules/jobs/services/job-service";

export const runtime = "nodejs";

/**
 * Endpoint interno del cron para generar alertas. Autenticación EXCLUSIVA por
 * encabezado `x-jobs-secret` (comparación en tiempo constante). No usa permisos de
 * usuario ni acepta un nombre de trabajo del cliente: ejecuta solo el job de alertas.
 * Rate limiting adicional al secreto; deshabilitado de forma segura si falta JOBS_SECRET.
 */
export async function POST(req: Request): Promise<Response> {
  // El endpoint queda deshabilitado de forma segura si no hay secreto configurado.
  if (!jobsEndpointEnabled()) {
    return Response.json({ error: "No disponible." }, { status: 404 });
  }
  const limited = await enforceRateLimit(req, RATE_RULES.jobs);
  if (limited) return limited;

  const recibido = req.headers.get("x-jobs-secret");
  if (!compararSecreto(recibido, process.env.JOBS_SECRET)) {
    return Response.json({ error: "No autorizado." }, { status: 401 });
  }
  const resultado = await ejecutarJobAlertas();
  if (resultado.status === 409) return Response.json({ error: resultado.mensaje }, { status: 409 });
  if (resultado.status === 500) return Response.json({ error: resultado.mensaje }, { status: 500 });
  return Response.json({ ok: true, ...resultado.resumen }, { status: 200 });
}
