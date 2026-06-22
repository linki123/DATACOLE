import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";

export type EstadoOption = { id: string; code: string; nombre: string };

/** Estados activos y no eliminados (para selects y filtros). */
export async function listActiveEstados(db: DbClient = prisma): Promise<EstadoOption[]> {
  return db.estadoColegio.findMany({
    where: { activo: true, deletedAt: null },
    select: { id: true, code: true, nombre: true },
    orderBy: [{ orden: "asc" }, { nombre: "asc" }],
  });
}

/** Verifica que un estado exista y no esté eliminado (para validación en servidor). */
export async function findEstadoById(
  id: string,
  db: DbClient = prisma,
): Promise<{ id: string } | null> {
  return db.estadoColegio.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
}

// --- Administración (Fase 10) ---

export type EstadoAdminRow = {
  id: string;
  code: string;
  nombre: string;
  descripcion: string | null;
  orden: number;
  activo: boolean;
  enUso: number; // colegios no eliminados que usan este estado
};

/** Lista completa (incluye inactivos) con conteo de uso, sin N+1 (groupBy). */
export async function listEstadosAdmin(db: DbClient = prisma): Promise<EstadoAdminRow[]> {
  const [estados, usos] = await Promise.all([
    db.estadoColegio.findMany({
      where: { deletedAt: null },
      select: { id: true, code: true, nombre: true, descripcion: true, orden: true, activo: true },
      orderBy: [{ orden: "asc" }, { nombre: "asc" }],
    }),
    db.colegio.groupBy({ by: ["estadoId"], where: { deletedAt: null, estadoId: { not: null } }, _count: { _all: true } }),
  ]);
  const usoMap = new Map(usos.map((u) => [u.estadoId as string, u._count._all]));
  return estados.map((e) => ({ ...e, enUso: usoMap.get(e.id) ?? 0 }));
}

/** Estado completo (no eliminado) para edición/auditoría. */
export async function findEstadoFull(id: string, db: DbClient = prisma) {
  return db.estadoColegio.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, code: true, nombre: true, descripcion: true, orden: true, activo: true },
  });
}

/** Cuenta colegios no eliminados que usan el estado (para bloquear borrado seguro). */
export async function countColegiosUsandoEstado(estadoId: string, db: DbClient = prisma): Promise<number> {
  return db.colegio.count({ where: { estadoId, deletedAt: null } });
}

export async function createEstado(
  data: { code: string; nombre: string; descripcion: string | null; orden: number; activo: boolean },
  db: DbClient = prisma,
): Promise<{ id: string }> {
  return db.estadoColegio.create({ data, select: { id: true } });
}

export async function updateEstado(
  id: string,
  data: { nombre: string; descripcion: string | null; orden: number; activo: boolean },
  db: DbClient = prisma,
): Promise<void> {
  await db.estadoColegio.update({ where: { id }, data });
}

export async function softDeleteEstado(id: string, db: DbClient = prisma): Promise<void> {
  await db.estadoColegio.update({ where: { id }, data: { deletedAt: new Date(), activo: false } });
}
