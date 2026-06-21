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
