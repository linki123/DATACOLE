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

export async function setRealizada(
  db: DbClient,
  id: string,
  resultado: string,
  proximaFecha: Date | null,
  realizadaAt?: Date,
): Promise<number> {
  const r = await db.reunion.updateMany({
    where: { id, estado: { in: ["PROGRAMADA", "CONFIRMADA", "REPROGRAMADA"] }, deletedAt: null },
    data: { estado: "REALIZADA", resultado, proximaFecha, realizadaAt: realizadaAt ?? new Date() },
  });
  return r.count;
}

/** Actualiza el bloque horario (inicio + fin) — para mover/redimensionar en el calendario. */
export async function setHorario(db: DbClient, id: string, fecha: Date, fin: Date | null): Promise<number> {
  const r = await db.reunion.updateMany({
    where: { id, estado: { in: ["PROGRAMADA", "CONFIRMADA", "REPROGRAMADA"] }, deletedAt: null },
    data: { fecha, fin },
  });
  return r.count;
}

export type EventoCalendarioData = {
  colegioId: string;
  responsableUserId: string;
  fecha: Date;
  fin: Date | null;
  recordatorioMinutos: number | null;
  asunto: string;
  descripcion: string | null;
  ubicacionEnlace: string | null;
  grupoCalendarioId: string | null;
};

/** Crea una reunión PROGRAMADA desde el calendario (sin resultado; modalidad opcional). */
export async function createEventoCalendario(db: DbClient, data: EventoCalendarioData): Promise<{ id: string }> {
  return db.reunion.create({
    data: {
      colegioId: data.colegioId,
      responsableUserId: data.responsableUserId,
      estado: "PROGRAMADA",
      modalidadId: null,
      fecha: data.fecha,
      fin: data.fin,
      recordatorioMinutos: data.recordatorioMinutos,
      asunto: data.asunto,
      descripcion: data.descripcion,
      ubicacionEnlace: data.ubicacionEnlace,
      grupoCalendarioId: data.grupoCalendarioId,
    },
    select: { id: true },
  });
}

const EDITABLES: EstadoReunion[] = ["PROGRAMADA", "CONFIRMADA", "REPROGRAMADA"];

/** Id de grupo de la copia (o null si la asignación no es múltiple). */
export async function getGrupoId(id: string, db: DbClient = prisma): Promise<string | null> {
  const r = await db.reunion.findUnique({ where: { id }, select: { grupoCalendarioId: true } });
  return r?.grupoCalendarioId ?? null;
}

/** Copias EDITABLES del grupo (las realizadas/canceladas conservan sus datos). */
export async function listGrupoEditable(grupoCalendarioId: string, db: DbClient = prisma): Promise<{ id: string }[]> {
  return db.reunion.findMany({
    where: { grupoCalendarioId, deletedAt: null, estado: { in: EDITABLES } },
    select: { id: true },
  });
}

export type CamposCompartidos = {
  asunto: string;
  colegioId: string;
  descripcion: string | null;
  ubicacionEnlace: string | null;
  fecha: Date;
  fin: Date | null;
  recordatorioMinutos: number | null;
};

/** Actualiza los campos COMPARTIDOS (no toca estado/resultado/realizadaAt) de una copia editable. */
export async function updateCamposCompartidos(db: DbClient, id: string, data: CamposCompartidos): Promise<number> {
  const r = await db.reunion.updateMany({ where: { id, deletedAt: null, estado: { in: EDITABLES } }, data });
  return r.count;
}

export async function replaceInducciones(db: DbClient, reunionId: string, planInduccionIds: string[]): Promise<void> {
  await db.reunionInduccion.deleteMany({ where: { reunionId } });
  for (const planInduccionId of [...new Set(planInduccionIds)]) {
    await db.reunionInduccion.create({ data: { reunionId, planInduccionId } });
  }
}

/** Datos editables de un evento del calendario (para precargar el formulario de edición). */
export async function getEditable(id: string, db: DbClient = prisma, opts?: Restrict) {
  const r = await db.reunion.findFirst({
    where: { id, deletedAt: null, ...isolation(opts) },
    select: {
      id: true, colegioId: true, asunto: true, descripcion: true, ubicacionEnlace: true,
      fecha: true, fin: true, recordatorioMinutos: true, grupoCalendarioId: true, estado: true,
      inducciones: { select: { planInduccionId: true } },
    },
  });
  if (!r) return null;
  const grupoCount = r.grupoCalendarioId
    ? await db.reunion.count({ where: { grupoCalendarioId: r.grupoCalendarioId, deletedAt: null } })
    : 1;
  return {
    id: r.id, colegioId: r.colegioId, titulo: r.asunto, descripcion: r.descripcion,
    ubicacionEnlace: r.ubicacionEnlace, inicio: r.fecha, fin: r.fin, recordatorioMinutos: r.recordatorioMinutos,
    grupoCalendarioId: r.grupoCalendarioId, grupoCount, estado: r.estado,
    planInduccionIds: r.inducciones.map((x) => x.planInduccionId),
  };
}

export async function setCancelada(db: DbClient, id: string, motivo: string | null): Promise<number> {
  const r = await db.reunion.updateMany({
    where: { id, estado: { in: ["PROGRAMADA", "CONFIRMADA", "REPROGRAMADA"] }, deletedAt: null },
    // El motivo se conserva en el resultado/auditoría (no se sobrescribe un resultado existente).
    data: { estado: "CANCELADA", resultado: motivo },
  });
  return r.count;
}

export async function setConfirmada(db: DbClient, id: string, confirmadaPorUserId: string | null, observacion: string | null, ahora: Date): Promise<number> {
  const r = await db.reunion.updateMany({
    where: { id, estado: { in: ["PROGRAMADA", "REPROGRAMADA"] }, deletedAt: null },
    data: { estado: "CONFIRMADA", confirmadaAt: ahora, confirmadaPorUserId, observacionConfirmacion: observacion },
  });
  return r.count;
}

/** Reprograma: deja la reunión en PROGRAMADA con la nueva fecha (el historial lo guarda el servicio). */
export async function setReprogramada(db: DbClient, id: string, fechaNueva: Date): Promise<number> {
  const r = await db.reunion.updateMany({
    where: { id, estado: { in: ["PROGRAMADA", "CONFIRMADA", "REPROGRAMADA"] }, deletedAt: null },
    data: { estado: "PROGRAMADA", fecha: fechaNueva, confirmadaAt: null, confirmadaPorUserId: null },
  });
  return r.count;
}

export async function crearReprogramacion(
  db: DbClient,
  data: { reunionId: string; fechaAnterior: Date; fechaNueva: Date; motivo: string; reprogramadaPorUserId: string | null },
): Promise<void> {
  await db.reunionReprogramacion.create({ data });
}

/** Datos de una reunión para el flujo (transiciones + reprogramación). */
export async function getFlujo(
  id: string,
  db: DbClient = prisma,
  opts?: Restrict,
): Promise<{ id: string; colegioId: string; estado: EstadoReunion; fecha: Date } | null> {
  return db.reunion.findFirst({
    where: { id, deletedAt: null, ...isolation(opts) },
    select: { id: true, colegioId: true, estado: true, fecha: true },
  });
}

// --- Inducciones de la reunión ---

export async function addInduccion(db: DbClient, reunionId: string, planInduccionId: string): Promise<void> {
  await db.reunionInduccion.create({ data: { reunionId, planInduccionId } });
}

/** Cuántas de las inducciones indicadas pertenecen a un plan VIGENTE del colegio (para validar). */
export async function contarInduccionesDelColegio(db: DbClient, colegioId: string, planInduccionIds: string[]): Promise<number> {
  if (planInduccionIds.length === 0) return 0;
  return db.planInduccion.count({
    where: { id: { in: planInduccionIds }, deletedAt: null, plan: { colegioId, deletedAt: null } },
  });
}

export async function listInduccionesDeReunion(reunionId: string, db: DbClient = prisma): Promise<{ planInduccionId: string; nombre: string }[]> {
  const rows = await db.reunionInduccion.findMany({
    where: { reunionId },
    select: { planInduccionId: true, planInduccion: { select: { nombre: true } } },
  });
  return rows.map((r) => ({ planInduccionId: r.planInduccionId, nombre: r.planInduccion.nombre }));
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
        select: { id: true, descripcion: true, estado: true, responsableUserId: true, fechaLimite: true, responsable: { select: { name: true } } },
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
