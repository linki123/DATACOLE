import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";

export type AsesorProfileRef = { id: string; deletedAt: Date | null };

/** Perfil por usuario SIN filtrar eliminados (para reactivar y evitar duplicados). */
export async function findByUserId(
  userId: string,
  db: DbClient = prisma,
): Promise<AsesorProfileRef | null> {
  return db.asesorProfile.findUnique({
    where: { userId },
    select: { id: true, deletedAt: true },
  });
}

export async function createProfile(db: DbClient, userId: string): Promise<void> {
  await db.asesorProfile.create({ data: { userId } });
}

export async function reactivateProfile(db: DbClient, id: string): Promise<void> {
  await db.asesorProfile.update({ where: { id }, data: { deletedAt: null } });
}

export async function softDeleteProfile(db: DbClient, id: string): Promise<void> {
  await db.asesorProfile.update({ where: { id }, data: { deletedAt: new Date() } });
}

/** Asignaciones activas del perfil (para bloquear cambios de rol con carga vigente). */
export async function countActiveAssignments(
  asesorProfileId: string,
  db: DbClient = prisma,
): Promise<number> {
  return db.asignacionColegio.count({
    where: { asesorProfileId, activo: true, deletedAt: null },
  });
}
