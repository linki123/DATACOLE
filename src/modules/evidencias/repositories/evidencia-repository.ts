import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";

export type EvidenciaRecord = {
  id: string;
  planId: string;
  tareaId: string | null;
  nombre: string;
  tipoMime: string;
  storageKey: string;
  deletedAt: Date | null;
};

export async function createEvidencia(
  db: DbClient,
  data: { planId: string; tareaId: string | null; nombre: string; tipoMime: string; tamanoBytes: number; storageKey: string; subidoPorUserId: string | null },
): Promise<{ id: string }> {
  return db.evidenciaPlan.create({ data, select: { id: true } });
}

export async function getById(id: string, db: DbClient = prisma): Promise<EvidenciaRecord | null> {
  return db.evidenciaPlan.findUnique({
    where: { id },
    select: { id: true, planId: true, tareaId: true, nombre: true, tipoMime: true, storageKey: true, deletedAt: true },
  });
}

export async function softDelete(db: DbClient, id: string): Promise<void> {
  await db.evidenciaPlan.update({ where: { id }, data: { deletedAt: new Date() } });
}

/** Verifica que una tarea pertenezca al plan indicado (no a otro plan). */
export async function tareaPerteneceAlPlan(tareaId: string, planId: string, db: DbClient = prisma): Promise<boolean> {
  const t = await db.tareaPlan.findFirst({
    where: { id: tareaId, deletedAt: null, planInduccion: { planId, deletedAt: null } },
    select: { id: true },
  });
  return Boolean(t);
}
