import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";

export type CategoriaRow = { id: string; code: string; nombre: string; orden: number; activo: boolean };
export type PrioridadRow = { id: string; code: string; nombre: string; nivel: number; orden: number; activo: boolean };
export type SlaPolicyRow = {
  id: string;
  code: string;
  nombre: string;
  categoriaId: string | null;
  categoriaNombre: string | null;
  prioridadId: string | null;
  prioridadNombre: string | null;
  primeraRespuestaHoras: number | null;
  resolucionHoras: number;
  proximoAVencerHoras: number;
  orden: number;
  activo: boolean;
};

export async function listCategorias(db: DbClient = prisma): Promise<CategoriaRow[]> {
  return db.categoriaTicket.findMany({ where: { deletedAt: null }, select: { id: true, code: true, nombre: true, orden: true, activo: true }, orderBy: [{ orden: "asc" }, { nombre: "asc" }] });
}
export async function listCategoriasActivas(db: DbClient = prisma): Promise<{ id: string; nombre: string }[]> {
  return db.categoriaTicket.findMany({ where: { activo: true, deletedAt: null }, select: { id: true, nombre: true }, orderBy: { orden: "asc" } });
}
export async function listPrioridades(db: DbClient = prisma): Promise<PrioridadRow[]> {
  return db.prioridad.findMany({ where: { deletedAt: null }, select: { id: true, code: true, nombre: true, nivel: true, orden: true, activo: true }, orderBy: [{ orden: "asc" }, { nivel: "desc" }] });
}
export async function listPrioridadesActivas(db: DbClient = prisma): Promise<{ id: string; nombre: string }[]> {
  return db.prioridad.findMany({ where: { activo: true, deletedAt: null }, select: { id: true, nombre: true }, orderBy: { orden: "asc" } });
}

export async function listSlaPolicies(db: DbClient = prisma): Promise<SlaPolicyRow[]> {
  const rows = await db.slaPolicy.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      code: true,
      nombre: true,
      categoriaId: true,
      prioridadId: true,
      primeraRespuestaHoras: true,
      resolucionHoras: true,
      proximoAVencerHoras: true,
      orden: true,
      activo: true,
      categoria: { select: { nombre: true } },
      prioridad: { select: { nombre: true } },
    },
    orderBy: [{ orden: "asc" }],
  });
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    nombre: r.nombre,
    categoriaId: r.categoriaId,
    categoriaNombre: r.categoria?.nombre ?? null,
    prioridadId: r.prioridadId,
    prioridadNombre: r.prioridad?.nombre ?? null,
    primeraRespuestaHoras: r.primeraRespuestaHoras,
    resolucionHoras: r.resolucionHoras,
    proximoAVencerHoras: r.proximoAVencerHoras,
    orden: r.orden,
    activo: r.activo,
  }));
}

/** Detecta otra política ACTIVA con la misma aplicabilidad (categoría+prioridad) → ambigüedad. */
export async function existeSlaAmbigua(
  categoriaId: string | null,
  prioridadId: string | null,
  exceptId: string | undefined,
  db: DbClient = prisma,
): Promise<boolean> {
  const found = await db.slaPolicy.findFirst({
    where: { activo: true, deletedAt: null, categoriaId, prioridadId, ...(exceptId ? { id: { not: exceptId } } : {}) },
    select: { id: true },
  });
  return Boolean(found);
}
