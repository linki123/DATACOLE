import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";
import type { Entregable, EntregableEstado, EntregableTipo } from "@/generated/prisma/client";

export type EntregableWriteData = {
  tipo: EntregableTipo;
  titulo: string;
  descripcion: string | null;
  autorUserId: string | null;
  moduloId: string | null;
  colegioId: string | null;
  url: string | null;
  evidenciaUrl: string | null;
  estado: EntregableEstado;
};

export type EntregableItem = Entregable & { revisiones: number };

export async function listEntregables(
  db: DbClient = prisma,
  opts?: { autorUserId?: string; tipo?: EntregableTipo },
): Promise<Array<Entregable & { _count: { revisiones: number } }>> {
  return db.entregable.findMany({
    where: { deletedAt: null, ...(opts?.autorUserId ? { autorUserId: opts.autorUserId } : {}), ...(opts?.tipo ? { tipo: opts.tipo } : {}) },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { revisiones: true } } },
    take: 500,
  });
}

export async function getEntregableById(id: string, db: DbClient = prisma): Promise<Entregable | null> {
  return db.entregable.findFirst({ where: { id, deletedAt: null } });
}

/** Verifica que un enlace/archivo no esté ya registrado (entre no eliminados). */
export async function findByUrl(url: string, db: DbClient = prisma): Promise<{ id: string } | null> {
  return db.entregable.findFirst({ where: { url, deletedAt: null }, select: { id: true } });
}

export async function createEntregable(db: DbClient, data: EntregableWriteData): Promise<{ id: string }> {
  return db.entregable.create({ data, select: { id: true } });
}

export async function updateEntregable(db: DbClient, id: string, data: EntregableWriteData): Promise<void> {
  await db.entregable.update({ where: { id }, data });
}

export async function addRevision(db: DbClient, entregableId: string, autorUserId: string | null, nota: string | null): Promise<void> {
  await db.entregableRevision.create({ data: { entregableId, autorUserId, nota } });
}

export async function softDeleteEntregable(db: DbClient, id: string): Promise<void> {
  await db.entregable.update({ where: { id }, data: { deletedAt: new Date() } });
}

/**
 * Cuenta entregables del tipo CREADOS o ACTUALIZADOS (revisión real) en el periodo.
 * Cuenta por entregable (sin doble conteo aunque tenga varias revisiones). `autorUserId`
 * acota a la actividad de un asesor (atribución por autor).
 */
export async function contarEntregablesEnPeriodo(
  db: DbClient,
  input: { tipo: EntregableTipo; autorUserId: string | null; inicio: Date; fin: Date },
): Promise<number> {
  const enRango = { gte: input.inicio, lt: input.fin };
  return db.entregable.count({
    where: {
      deletedAt: null,
      tipo: input.tipo,
      ...(input.autorUserId ? { autorUserId: input.autorUserId } : {}),
      OR: [{ createdAt: enRango }, { revisiones: { some: { createdAt: enRango } } }],
    },
  });
}
