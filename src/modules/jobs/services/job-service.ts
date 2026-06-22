import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { generarAlertas } from "@/modules/alertas/services/generador-service";
import * as repo from "@/modules/jobs/repositories/job-repository";

const JOB_ALERTAS = "ALERTAS";
const LEASE_SEGUNDOS = Number(process.env.JOBS_LOCK_SECONDS ?? 300);

export type ResultadoJob = {
  status: 200 | 409 | 500;
  resumen?: { procesados: number; creados: number; actualizados: number; resueltas: number; errores: number };
  mensaje?: string;
};

/**
 * Ejecuta el job de alertas con bloqueo recuperable: adquiere el lease (409 si hay
 * otro en curso vigente), registra `JobExecution`, genera alertas y libera el lock
 * en `finally`. Un fallo marca ERROR con mensaje seguro (sin secretos ni stack).
 */
export async function ejecutarJobAlertas(): Promise<ResultadoJob> {
  const lockToken = randomUUID();
  const lockedUntil = new Date(Date.now() + LEASE_SEGUNDOS * 1000);
  const adquirido = await repo.adquirirLock(prisma, JOB_ALERTAS, lockToken, lockedUntil);
  if (!adquirido) {
    return { status: 409, mensaje: "Ya hay una ejecución en curso." };
  }

  const exec = await repo.iniciarEjecucion(prisma, JOB_ALERTAS);
  try {
    const resumen = await generarAlertas(new Date());
    await repo.finalizarEjecucion(prisma, exec.id, {
      estado: "OK",
      procesados: resumen.procesados,
      creados: resumen.creados,
      actualizados: resumen.actualizados + resumen.resueltas,
      errores: resumen.errores,
      mensaje: null,
    });
    return { status: 200, resumen };
  } catch {
    // Mensaje genérico: nunca secretos ni stack traces en la BD.
    await repo.finalizarEjecucion(prisma, exec.id, { estado: "ERROR", mensaje: "Error al generar alertas." });
    return { status: 500, mensaje: "Error al generar alertas." };
  } finally {
    await repo.liberarLock(prisma, JOB_ALERTAS, lockToken).catch(() => undefined);
  }
}
