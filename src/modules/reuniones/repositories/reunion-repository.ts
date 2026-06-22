import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import type { DbClient } from "@/lib/db";
import type { EstadoReunion, ReunionDetail, ReunionListItem } from "@/modules/reuniones/types";

type Restrict = { restrictToAsesorProfileId?: string };

function isolation(opts?: Restrict) {
  return opts?.restrictToAsesorProfileId
    ? { colegio: { asignaciones: { some: { asesorProfileId: opts.restrictToAsesorProfileId, activo: true, deletedAt: null } } } }
    : {};
}

export type ReunionWriteData = {
  modalidadId: string | null;
  responsableUserId: string | null;
  fecha: Date;
  asunto: string;
  descripcion: string | null;
  ubicacionEnlace: string | null;
  proximaFecha: Date | null;
};

export async function create(db: DbClient, colegioId: string, data: ReunionWriteData): Promise<{ id: string }> {
  return db.reunion.create({ data: { colegioId, ...data }, select: { id: true } });
}

export async function getEstado(
  id: string,
  db: DbClient = prisma,
  opts?: Restrict,
): Promise<{ id: string; colegioId: string; estado: EstadoReunion } | null> {
  return db.reunion.findFirst({
    where: { id, deletedAt: null, ...isolation(opts) },
    select: { id: true, colegioId: true, estado: true },
  });
}

export async function update(db: DbClient, id: string, data: ReunionWriteData): Promise<void> {
  await db.reunion.update({ where: { id }, data });
}

export async function setRealizada(db: DbClient, id: string, resultado: string, proximaFecha: Date | null): Promise<number> {
  const r = await db.reunion.updateMany({
    where: { id, estado: "PROGRAMADA", deletedAt: null },
    data: { estado: "REALIZADA", resultado, proximaFecha },
  });
  return r.count;
}

export async function setCancelada(db: DbClient, id: string): Promise<number> {
  const r = await db.reunion.updateMany({ where: { id, estado: "PROGRAMADA", deletedAt: null }, data: { estado: "CANCELADA" } });
  return r.count;
}

export async function listByColegio(colegioId: string, db: DbClient = prisma): Promise<ReunionListItem[]> {
  const rows = await db.reunion.findMany({
    where: { colegioId, deletedAt: null },
    select: { id: true, fecha: true, asunto: true, estado: true, proximaFecha: true, modalidad: { select: { nombre: true } } },
    orderBy: { fecha: "desc" },
  });
  return rows.map((r) => ({
    id: r.id,
    fecha: r.fecha,
    asunto: r.asunto,
    estado: r.estado,
    modalidadNombre: r.modalidad?.nombre ?? null,
    proximaFecha: r.proximaFecha,
  }));
}

export async function getById(id: string, db: DbClient = prisma, opts?: Restrict): Promise<ReunionDetail | null> {
  const r = await db.reunion.findFirst({
    where: { id, deletedAt: null, ...isolation(opts) },
    select: {
      id: true,
      colegioId: true,
      fecha: true,
      asunto: true,
      descripcion: true,
      estado: true,
      resultado: true,
      ubicacionEnlace: true,
      proximaFecha: true,
      modalidadId: true,
      responsableUserId: true,
      colegio: { select: { nombre: true } },
      modalidad: { select: { nombre: true } },
      responsable: { select: { name: true } },
      participantesUsuarios: { select: { id: true, userId: true, user: { select: { name: true, isActive: true } } } },
      participantesContactos: { select: { id: true, contactoId: true, contacto: { select: { nombres: true, apellidos: true } } } },
      acuerdos: {
        where: { deletedAt: null },
        orderBy: { createdAt: "asc" },
        select: { id: true, descripcion: true, estado: true, responsableUserId: true, fechaLimite: true, requiereTicket: true, responsable: { select: { name: true } } },
      },
    },
  });
  if (!r) return null;
  return {
    id: r.id,
    colegioId: r.colegioId,
    colegioNombre: r.colegio.nombre,
    fecha: r.fecha,
    asunto: r.asunto,
    descripcion: r.descripcion,
    estado: r.estado,
    resultado: r.resultado,
    ubicacionEnlace: r.ubicacionEnlace,
    proximaFecha: r.proximaFecha,
    modalidadId: r.modalidadId,
    modalidadNombre: r.modalidad?.nombre ?? null,
    responsableUserId: r.responsableUserId,
    responsableNombre: r.responsable?.name ?? null,
    participantesUsuarios: r.participantesUsuarios.map((p) => ({ id: p.id, userId: p.userId, nombre: p.user.name, activo: p.user.isActive })),
    participantesContactos: r.participantesContactos.map((p) => ({ id: p.id, contactoId: p.contactoId, nombre: `${p.contacto.nombres} ${p.contacto.apellidos}` })),
    acuerdos: r.acuerdos.map((a) => ({
      id: a.id,
      descripcion: a.descripcion,
      estado: a.estado,
      responsableUserId: a.responsableUserId,
      responsableNombre: a.responsable?.name ?? null,
      fechaLimite: a.fechaLimite,
      requiereTicket: a.requiereTicket,
      ticketId: null, // se completa en Fase 7 (relación Ticket.acuerdoId)
    })),
  };
}

// --- Participantes ---

export async function findUsuarioActivo(id: string, db: DbClient = prisma): Promise<{ id: string } | null> {
  return db.user.findFirst({ where: { id, isActive: true, deletedAt: null }, select: { id: true } });
}

export async function listUsuariosActivos(db: DbClient = prisma): Promise<{ id: string; name: string }[]> {
  return db.user.findMany({ where: { isActive: true, deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } });
}

export async function findContactoActivoEnColegio(contactoId: string, colegioId: string, db: DbClient = prisma): Promise<{ id: string } | null> {
  return db.contacto.findFirst({ where: { id: contactoId, colegioId, activo: true, deletedAt: null }, select: { id: true } });
}

export async function addParticipanteUsuario(db: DbClient, reunionId: string, userId: string): Promise<{ id: string }> {
  return db.reunionUsuario.create({ data: { reunionId, userId }, select: { id: true } });
}

export async function addParticipanteContacto(db: DbClient, reunionId: string, contactoId: string): Promise<{ id: string }> {
  return db.reunionContacto.create({ data: { reunionId, contactoId }, select: { id: true } });
}

export async function getParticipanteUsuario(id: string, db: DbClient = prisma): Promise<{ id: string; reunionId: string } | null> {
  return db.reunionUsuario.findUnique({ where: { id }, select: { id: true, reunionId: true } });
}

export async function getParticipanteContacto(id: string, db: DbClient = prisma): Promise<{ id: string; reunionId: string } | null> {
  return db.reunionContacto.findUnique({ where: { id }, select: { id: true, reunionId: true } });
}

export async function removeParticipanteUsuario(db: DbClient, id: string): Promise<void> {
  await db.reunionUsuario.delete({ where: { id } });
}

export async function removeParticipanteContacto(db: DbClient, id: string): Promise<void> {
  await db.reunionContacto.delete({ where: { id } });
}

export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}
