import { compararSecreto } from "@/lib/secret";
import { ejecutarJobAlertas } from "@/modules/jobs/services/job-service";

/**
 * Endpoint interno del cron para generar alertas. Autenticación EXCLUSIVA por
 * encabezado `x-jobs-secret` (comparación en tiempo constante). No usa permisos de
 * usuario ni acepta un nombre de trabajo del cliente: ejecuta solo el job de alertas.
 */
export async function POST(req: Request): Promise<Response> {
  const recibido = req.headers.get("x-jobs-secret");
  if (!compararSecreto(recibido, process.env.JOBS_SECRET)) {
    return Response.json({ error: "No autorizado." }, { status: 401 });
  }
  const resultado = await ejecutarJobAlertas();
  if (resultado.status === 409) return Response.json({ error: resultado.mensaje }, { status: 409 });
  if (resultado.status === 500) return Response.json({ error: resultado.mensaje }, { status: 500 });
  return Response.json({ ok: true, ...resultado.resumen }, { status: 200 });
}
