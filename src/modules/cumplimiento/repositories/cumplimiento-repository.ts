import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";
import { rangoDia } from "@/modules/metas/periodo";

const UMBRAL_DEFECTO = 4;

/** Umbral diario configurado (singleton `DEFAULT`). Fallback seguro a 4 si no existe fila. */
export async function getUmbralDiario(db: DbClient = prisma): Promise<number> {
  const cfg = await db.configuracionCumplimiento.findUnique({ where: { code: "DEFAULT" }, select: { umbralDiario: true } });
  return cfg?.umbralDiario ?? UMBRAL_DEFECTO;
}

export async function upsertUmbralDiario(db: DbClient, umbralDiario: number): Promise<void> {
  await db.configuracionCumplimiento.upsert({
    where: { code: "DEFAULT" },
    update: { umbralDiario },
    create: { code: "DEFAULT", umbralDiario },
  });
}

export type ConteoCumplimiento = { programadasHoy: number; agendadasHoy: number; realizadasHoy: number };

/**
 * Conteos del día (hora de Lima) atribuidos a `userId` (responsable). Indicadores separados:
 *  - realizadasHoy: reuniones REALIZADAS cuya FECHA REAL `realizadaAt` cae hoy
 *    (no la fecha programada). Cada actividad cuenta una sola vez (no por inducción).
 *  - programadasHoy: reuniones agendadas para hoy (`fecha`) y no canceladas.
 *  - agendadasHoy: actividades CREADAS hoy (`createdAt`), no canceladas.
 */
export async function contarCumplimientoDia(db: DbClient, userId: string, ahora: Date): Promise<ConteoCumplimiento> {
  const { inicio, fin } = rangoDia(ahora);
  const base = { responsableUserId: userId, deletedAt: null } as const;
  const [realizadasHoy, programadasHoy, agendadasHoy] = await Promise.all([
    db.reunion.count({ where: { ...base, estado: "REALIZADA", realizadaAt: { gte: inicio, lt: fin } } }),
    db.reunion.count({ where: { ...base, fecha: { gte: inicio, lt: fin }, estado: { not: "CANCELADA" } } }),
    db.reunion.count({ where: { ...base, createdAt: { gte: inicio, lt: fin }, estado: { not: "CANCELADA" } } }),
  ]);
  return { realizadasHoy, programadasHoy, agendadasHoy };
}
