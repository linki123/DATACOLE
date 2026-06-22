import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";

/** Catálogos CRM configurables: tipos de contacto y modalidades de reunión. */

export type TipoContactoRow = { id: string; code: string; nombre: string; orden: number; activo: boolean };
export type ModalidadRow = { id: string; code: string; nombre: string; requiereUbicacion: boolean; orden: number; activo: boolean };

export async function listTiposContacto(db: DbClient = prisma): Promise<TipoContactoRow[]> {
  return db.tipoContacto.findMany({
    where: { deletedAt: null },
    select: { id: true, code: true, nombre: true, orden: true, activo: true },
    orderBy: [{ orden: "asc" }, { nombre: "asc" }],
  });
}

export async function listTiposContactoActivos(db: DbClient = prisma): Promise<{ id: string; nombre: string }[]> {
  return db.tipoContacto.findMany({ where: { activo: true, deletedAt: null }, select: { id: true, nombre: true }, orderBy: { orden: "asc" } });
}

export async function findTipoContactoById(id: string, db: DbClient = prisma) {
  return db.tipoContacto.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
}

export async function listModalidades(db: DbClient = prisma): Promise<ModalidadRow[]> {
  return db.modalidadReunion.findMany({
    where: { deletedAt: null },
    select: { id: true, code: true, nombre: true, requiereUbicacion: true, orden: true, activo: true },
    orderBy: [{ orden: "asc" }, { nombre: "asc" }],
  });
}

export async function listModalidadesActivas(db: DbClient = prisma): Promise<{ id: string; nombre: string }[]> {
  return db.modalidadReunion.findMany({ where: { activo: true, deletedAt: null }, select: { id: true, nombre: true }, orderBy: { orden: "asc" } });
}

export async function findModalidadById(id: string, db: DbClient = prisma): Promise<{ id: string; requiereUbicacion: boolean } | null> {
  return db.modalidadReunion.findFirst({ where: { id, deletedAt: null }, select: { id: true, requiereUbicacion: true } });
}
