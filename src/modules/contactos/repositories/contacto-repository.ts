import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";
import type { ContactoListItem } from "@/modules/contactos/types";

export type ContactoWriteData = {
  nombres: string;
  apellidos: string;
  cargo: string | null;
  telefono: string | null;
  email: string | null;
  tipoContactoId: string | null;
  esPrincipal: boolean;
  observaciones: string | null;
  activo: boolean;
};

export async function listByColegio(colegioId: string, db: DbClient = prisma): Promise<ContactoListItem[]> {
  const rows = await db.contacto.findMany({
    where: { colegioId, deletedAt: null },
    select: {
      id: true,
      nombres: true,
      apellidos: true,
      cargo: true,
      telefono: true,
      email: true,
      tipoContactoId: true,
      esPrincipal: true,
      observaciones: true,
      activo: true,
      tipoContacto: { select: { nombre: true } },
    },
    orderBy: [{ esPrincipal: "desc" }, { apellidos: "asc" }, { nombres: "asc" }],
  });
  return rows.map((r) => ({
    id: r.id,
    nombres: r.nombres,
    apellidos: r.apellidos,
    cargo: r.cargo,
    telefono: r.telefono,
    email: r.email,
    tipoContactoId: r.tipoContactoId,
    tipoContactoNombre: r.tipoContacto?.nombre ?? null,
    esPrincipal: r.esPrincipal,
    observaciones: r.observaciones,
    activo: r.activo,
  }));
}

export async function getById(
  id: string,
  db: DbClient = prisma,
): Promise<{ id: string; colegioId: string; esPrincipal: boolean; activo: boolean } | null> {
  return db.contacto.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, colegioId: true, esPrincipal: true, activo: true },
  });
}

export async function create(db: DbClient, colegioId: string, data: ContactoWriteData): Promise<{ id: string }> {
  return db.contacto.create({ data: { colegioId, ...data }, select: { id: true } });
}

export async function update(db: DbClient, id: string, data: ContactoWriteData): Promise<void> {
  await db.contacto.update({ where: { id }, data });
}

export async function softDelete(db: DbClient, id: string): Promise<void> {
  await db.contacto.update({ where: { id }, data: { deletedAt: new Date(), activo: false, esPrincipal: false } });
}
