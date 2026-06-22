import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";

export type EstadoAcuerdo = "PENDIENTE" | "EN_PROGRESO" | "CUMPLIDO" | "CANCELADO";

export type AcuerdoRecord = {
  id: string;
  reunionId: string;
  colegioId: string;
  estado: EstadoAcuerdo;
  requiereTicket: boolean;
};

export type AcuerdoWriteData = {
  descripcion: string;
  responsableUserId: string | null;
  fechaLimite: Date | null;
  requiereTicket: boolean;
};

export async function getReunion(reunionId: string, db: DbClient = prisma): Promise<{ id: string; colegioId: string } | null> {
  return db.reunion.findFirst({ where: { id: reunionId, deletedAt: null }, select: { id: true, colegioId: true } });
}

export async function findUsuarioActivo(id: string, db: DbClient = prisma): Promise<{ id: string } | null> {
  return db.user.findFirst({ where: { id, isActive: true, deletedAt: null }, select: { id: true } });
}

export async function getById(id: string, db: DbClient = prisma): Promise<AcuerdoRecord | null> {
  return db.acuerdo.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, reunionId: true, colegioId: true, estado: true, requiereTicket: true },
  });
}

export async function create(
  db: DbClient,
  data: { reunionId: string; colegioId: string } & AcuerdoWriteData,
): Promise<{ id: string }> {
  return db.acuerdo.create({ data, select: { id: true } });
}

export async function update(db: DbClient, id: string, data: AcuerdoWriteData): Promise<void> {
  await db.acuerdo.update({ where: { id }, data });
}

export async function setEstado(db: DbClient, id: string, estado: EstadoAcuerdo): Promise<void> {
  await db.acuerdo.update({ where: { id }, data: { estado } });
}

export async function softDelete(db: DbClient, id: string): Promise<void> {
  await db.acuerdo.update({ where: { id }, data: { deletedAt: new Date() } });
}
