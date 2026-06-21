import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";
import type { PaginationParams } from "@/lib/pagination";
import type { ColegioDetail, ColegioListFilters, ColegioListItem } from "@/modules/colegios/types";

export type ColegioWriteData = {
  nombre: string;
  urlInstancia?: string;
  estadoId?: string;
  contactoPrincipal?: string;
  telefono?: string;
  email?: string;
  ciudad?: string;
  distrito?: string;
  observaciones?: string;
};

// Los campos opcionales ausentes se persisten como null (edición = reemplazo).
function toData(d: ColegioWriteData) {
  return {
    nombre: d.nombre,
    urlInstancia: d.urlInstancia ?? null,
    estadoId: d.estadoId ?? null,
    contactoPrincipal: d.contactoPrincipal ?? null,
    telefono: d.telefono ?? null,
    email: d.email ?? null,
    ciudad: d.ciudad ?? null,
    distrito: d.distrito ?? null,
    observaciones: d.observaciones ?? null,
  };
}

export async function findColegioDetail(
  id: string,
  db: DbClient = prisma,
): Promise<ColegioDetail | null> {
  return db.colegio.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      nombre: true,
      urlInstancia: true,
      estadoId: true,
      contactoPrincipal: true,
      telefono: true,
      email: true,
      ciudad: true,
      distrito: true,
      observaciones: true,
      activo: true,
      deletedAt: true,
      // El estado relacionado se muestra aunque luego esté inactivo.
      estado: { select: { id: true, nombre: true, activo: true } },
    },
  });
}

export async function listColegios(
  filters: ColegioListFilters,
  pagination: PaginationParams,
  db: DbClient = prisma,
): Promise<{ items: ColegioListItem[]; total: number }> {
  const where = {
    deletedAt: null,
    ...(filters.estadoId ? { estadoId: filters.estadoId } : {}),
    ...(typeof filters.activo === "boolean" ? { activo: filters.activo } : {}),
    ...(filters.ciudad ? { ciudad: { contains: filters.ciudad, mode: "insensitive" as const } } : {}),
    ...(filters.search ? { nombre: { contains: filters.search, mode: "insensitive" as const } } : {}),
  };

  const [items, total] = await Promise.all([
    db.colegio.findMany({
      where,
      select: {
        id: true,
        nombre: true,
        ciudad: true,
        activo: true,
        estado: { select: { code: true, nombre: true } },
      },
      orderBy: { nombre: "asc" },
      skip: (pagination.page - 1) * pagination.pageSize,
      take: pagination.pageSize,
    }),
    db.colegio.count({ where }),
  ]);

  return { items, total };
}

export async function createColegio(db: DbClient, data: ColegioWriteData): Promise<{ id: string }> {
  return db.colegio.create({ data: toData(data), select: { id: true } });
}

export async function updateColegio(db: DbClient, id: string, data: ColegioWriteData): Promise<void> {
  await db.colegio.update({ where: { id }, data: toData(data) });
}

export async function setActive(db: DbClient, id: string, activo: boolean): Promise<void> {
  await db.colegio.update({ where: { id }, data: { activo } });
}

export async function softDeleteColegio(db: DbClient, id: string): Promise<void> {
  await db.colegio.update({ where: { id }, data: { deletedAt: new Date(), activo: false } });
}
