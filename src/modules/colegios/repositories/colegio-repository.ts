import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";
import type { PaginationParams } from "@/lib/pagination";
import type { SortDir } from "@/lib/sort";
import type {
  ColegioAsignable,
  ColegioDetail,
  ColegioListFilters,
  ColegioListItem,
} from "@/modules/colegios/types";

export const COLEGIO_SORT_FIELDS = ["nombre", "ciudad", "activo"] as const;
export type ColegioSortField = (typeof COLEGIO_SORT_FIELDS)[number];
export type ColegioSort = { field: ColegioSortField; dir: SortDir };

function colegioOrderBy(sort?: ColegioSort) {
  switch (sort?.field) {
    case "ciudad":
      return { ciudad: sort.dir };
    case "activo":
      return { activo: sort.dir };
    case "nombre":
      return { nombre: sort.dir };
    default:
      return { nombre: "asc" as const };
  }
}

export type ColegioWriteData = {
  codigo?: string;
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
    codigo: d.codigo ?? null,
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
  opts?: { restrictToAsesorProfileId?: string },
): Promise<ColegioDetail | null> {
  const colegio = await db.colegio.findFirst({
    where: {
      id,
      deletedAt: null,
      // Aislamiento: un ASESOR solo accede a colegios asignados activamente a su perfil.
      ...(opts?.restrictToAsesorProfileId
        ? {
            asignaciones: {
              some: { asesorProfileId: opts.restrictToAsesorProfileId, activo: true, deletedAt: null },
            },
          }
        : {}),
    },
    select: {
      id: true,
      codigo: true,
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
      // Asesor actual (asignación activa).
      asignaciones: {
        where: { activo: true, deletedAt: null },
        take: 1,
        select: {
          asesorProfile: { select: { id: true, user: { select: { id: true, name: true, username: true } } } },
        },
      },
    },
  });

  if (!colegio) return null;

  const activa = colegio.asignaciones[0];
  return {
    id: colegio.id,
    codigo: colegio.codigo,
    nombre: colegio.nombre,
    urlInstancia: colegio.urlInstancia,
    estadoId: colegio.estadoId,
    estado: colegio.estado,
    contactoPrincipal: colegio.contactoPrincipal,
    telefono: colegio.telefono,
    email: colegio.email,
    ciudad: colegio.ciudad,
    distrito: colegio.distrito,
    observaciones: colegio.observaciones,
    activo: colegio.activo,
    deletedAt: colegio.deletedAt,
    asesorActual: activa
      ? {
          asesorProfileId: activa.asesorProfile.id,
          userId: activa.asesorProfile.user.id,
          name: activa.asesorProfile.user.name,
          username: activa.asesorProfile.user.username,
        }
      : null,
  };
}

/** Colegios asignables: activos, no eliminados y SIN asignación activa. */
export async function listAssignableColegios(db: DbClient = prisma): Promise<ColegioAsignable[]> {
  return db.colegio.findMany({
    where: { activo: true, deletedAt: null, asignaciones: { none: { activo: true, deletedAt: null } } },
    select: { id: true, nombre: true },
    orderBy: { nombre: "asc" },
  });
}

/** Colegio asignable por id (activo y no eliminado) — para validar en la asignación. */
export async function findAssignableColegioById(
  db: DbClient,
  id: string,
): Promise<{ id: string } | null> {
  return db.colegio.findFirst({ where: { id, activo: true, deletedAt: null }, select: { id: true } });
}

export async function listColegios(
  filters: ColegioListFilters,
  pagination: PaginationParams,
  db: DbClient = prisma,
  opts?: { restrictToAsesorProfileId?: string; sort?: ColegioSort },
): Promise<{ items: ColegioListItem[]; total: number }> {
  const where = {
    deletedAt: null,
    ...(filters.estadoId ? { estadoId: filters.estadoId } : {}),
    ...(typeof filters.activo === "boolean" ? { activo: filters.activo } : {}),
    ...(filters.ciudad ? { ciudad: { contains: filters.ciudad, mode: "insensitive" as const } } : {}),
    ...(filters.search ? { nombre: { contains: filters.search, mode: "insensitive" as const } } : {}),
    // Aislamiento: un ASESOR solo ve colegios asignados activamente a su perfil.
    ...(opts?.restrictToAsesorProfileId
      ? { asignaciones: { some: { asesorProfileId: opts.restrictToAsesorProfileId, activo: true, deletedAt: null } } }
      : {}),
  };

  const [items, total] = await Promise.all([
    db.colegio.findMany({
      where,
      select: {
        id: true,
        codigo: true,
        nombre: true,
        ciudad: true,
        activo: true,
        estado: { select: { code: true, nombre: true } },
      },
      orderBy: colegioOrderBy(opts?.sort),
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

/** Busca un colegio por su `codigo` estable (clave de idempotencia de la importación). */
export async function findByCodigo(
  db: DbClient,
  codigo: string,
): Promise<{ id: string; nombre: string; deletedAt: Date | null } | null> {
  return db.colegio.findUnique({ where: { codigo }, select: { id: true, nombre: true, deletedAt: true } });
}

/** Trae en lote los colegios existentes por `codigo` (para la vista previa de importación). */
export async function findManyByCodigos(
  db: DbClient,
  codigos: string[],
): Promise<Map<string, { id: string; nombre: string; deletedAt: Date | null }>> {
  if (codigos.length === 0) return new Map();
  const rows = await db.colegio.findMany({
    where: { codigo: { in: codigos } },
    select: { id: true, codigo: true, nombre: true, deletedAt: true },
  });
  return new Map(rows.filter((r) => r.codigo).map((r) => [r.codigo as string, { id: r.id, nombre: r.nombre, deletedAt: r.deletedAt }]));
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
