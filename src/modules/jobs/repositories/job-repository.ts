import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import type { DbClient } from "@/lib/db";

/**
 * Bloqueo recuperable por lease. La adquisición es atómica: `updateMany` sobre un
 * lock EXPIRADO queda serializado por el bloqueo de fila de PostgreSQL (Read
 * Committed re-evalúa el WHERE), por lo que solo un proceso lo obtiene; si no hay
 * lock, lo crea (P2002 → otro lo tiene). Liberar solo con el mismo `lockToken`.
 */
export async function adquirirLock(db: DbClient, jobCode: string, lockToken: string, lockedUntil: Date): Promise<boolean> {
  const upd = await db.jobLock.updateMany({ where: { jobCode, lockedUntil: { lt: new Date() } }, data: { lockToken, lockedUntil } });
  if (upd.count === 1) return true;
  try {
    await db.jobLock.create({ data: { jobCode, lockToken, lockedUntil } });
    return true;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return false;
    throw error;
  }
}

export async function liberarLock(db: DbClient, jobCode: string, lockToken: string): Promise<void> {
  await db.jobLock.deleteMany({ where: { jobCode, lockToken } });
}

export async function iniciarEjecucion(db: DbClient, jobCode: string): Promise<{ id: string }> {
  return db.jobExecution.create({ data: { jobCode, estado: "EN_CURSO" }, select: { id: true } });
}

export async function finalizarEjecucion(
  db: DbClient,
  id: string,
  data: { estado: "OK" | "ERROR"; procesados?: number; creados?: number; actualizados?: number; errores?: number; mensaje?: string | null },
): Promise<void> {
  await db.jobExecution.update({
    where: { id },
    data: {
      estado: data.estado,
      finishedAt: new Date(),
      procesados: data.procesados ?? 0,
      creados: data.creados ?? 0,
      actualizados: data.actualizados ?? 0,
      errores: data.errores ?? 0,
      mensaje: data.mensaje ?? null,
    },
  });
}

export { prisma as jobPrisma };
