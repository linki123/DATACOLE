import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";

/** Catálogos configurables de recuperación: inducciones (+ tareas plantilla) y estados de tarea. */

export type InduccionRow = {
  id: string;
  code: string;
  nombre: string;
  descripcion: string | null;
  orden: number;
  activo: boolean;
  tareas: { id: string; titulo: string; descripcion: string | null; orden: number; peso: number }[];
};

export async function listInducciones(db: DbClient = prisma): Promise<InduccionRow[]> {
  const rows = await db.induccion.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      code: true,
      nombre: true,
      descripcion: true,
      orden: true,
      activo: true,
      tareas: { where: { deletedAt: null }, select: { id: true, titulo: true, descripcion: true, orden: true, peso: true }, orderBy: { orden: "asc" } },
    },
    orderBy: [{ orden: "asc" }, { nombre: "asc" }],
  });
  return rows;
}

export async function listInduccionesActivas(db: DbClient = prisma): Promise<{ id: string; code: string; nombre: string }[]> {
  return db.induccion.findMany({ where: { activo: true, deletedAt: null }, select: { id: true, code: true, nombre: true }, orderBy: { orden: "asc" } });
}

/** Plantillas oficiales ACTIVAS (con sus tareas no eliminadas, ordenadas) para copiar a un plan. */
export async function listInduccionesActivasConTareas(db: DbClient = prisma): Promise<InduccionRow[]> {
  return db.induccion.findMany({
    where: { activo: true, deletedAt: null },
    select: {
      id: true,
      code: true,
      nombre: true,
      descripcion: true,
      orden: true,
      activo: true,
      tareas: { where: { deletedAt: null }, select: { id: true, titulo: true, descripcion: true, orden: true, peso: true }, orderBy: { orden: "asc" } },
    },
    orderBy: [{ orden: "asc" }, { nombre: "asc" }],
  });
}

export async function findInduccionById(id: string, db: DbClient = prisma) {
  return db.induccion.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
}

export type EstadoTareaRow = { id: string; code: string; nombre: string; orden: number; activo: boolean };

export async function listEstadosTarea(db: DbClient = prisma): Promise<EstadoTareaRow[]> {
  return db.estadoTarea.findMany({
    where: { deletedAt: null },
    select: { id: true, code: true, nombre: true, orden: true, activo: true },
    orderBy: [{ orden: "asc" }, { nombre: "asc" }],
  });
}

export async function listEstadosTareaActivos(db: DbClient = prisma): Promise<{ id: string; nombre: string }[]> {
  return db.estadoTarea.findMany({ where: { activo: true, deletedAt: null }, select: { id: true, nombre: true }, orderBy: { orden: "asc" } });
}

export async function findEstadoTareaById(id: string, db: DbClient = prisma) {
  return db.estadoTarea.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
}
