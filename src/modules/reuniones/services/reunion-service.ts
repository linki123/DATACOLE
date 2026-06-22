import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/rbac";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { resolverRestriccionAsesor } from "@/modules/asesores/isolation";
import { findColegioAccesible } from "@/modules/colegios/access";
import { findModalidadById, listModalidadesActivas } from "@/modules/configuracion/repositories/crm-config-repository";
import * as repo from "@/modules/reuniones/repositories/reunion-repository";
import type { ReunionCreateInput, ReunionUpdateInput } from "@/modules/reuniones/schemas/reunion-schema";
import type { ReunionDetail, ReunionListItem } from "@/modules/reuniones/types";

const TX_OPTS = { timeout: 10_000, maxWait: 5_000 } as const;
type Restrict = { restrictToAsesorProfileId?: string };

function parseFechaObligatoria(value: string): Date {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new ValidationError("La fecha no es válida.");
  return d;
}
function parseFechaOpcional(value?: string): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

async function validarModalidadYUbicacion(client: PrismaClient, modalidadId: string, ubicacion: string | null): Promise<void> {
  const modalidad = await findModalidadById(modalidadId, client);
  if (!modalidad) throw new ValidationError("La modalidad seleccionada no existe o está inactiva.");
  if (modalidad.requiereUbicacion && !ubicacion) {
    throw new ValidationError("Esta modalidad requiere indicar ubicación o enlace.");
  }
}

async function validarResponsable(client: PrismaClient, responsableUserId?: string): Promise<void> {
  if (!responsableUserId) return;
  if (!(await repo.findUsuarioActivo(responsableUserId, client))) {
    throw new ValidationError("El responsable indicado no es un usuario activo.");
  }
}

// ===================== Núcleos =====================

export async function crearReunionCore(
  client: PrismaClient,
  input: { colegioId: string; data: ReunionCreateInput; actorUserId: string | null } & Restrict,
): Promise<{ id: string }> {
  const colegio = await findColegioAccesible(input.colegioId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("El colegio no existe.");
  const ubicacion = input.data.ubicacionEnlace ?? null;
  await validarModalidadYUbicacion(client, input.data.modalidadId, ubicacion);
  await validarResponsable(client, input.data.responsableUserId);

  return client.$transaction(async (tx) => {
    const created = await repo.create(tx, input.colegioId, {
      modalidadId: input.data.modalidadId,
      responsableUserId: input.data.responsableUserId ?? null,
      fecha: parseFechaObligatoria(input.data.fecha),
      asunto: input.data.asunto,
      descripcion: input.data.descripcion ?? null,
      ubicacionEnlace: ubicacion,
      proximaFecha: parseFechaOpcional(input.data.proximaFecha),
    });
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "INSERT", entity: "Reunion", entityId: created.id, after: { colegioId: input.colegioId, asunto: input.data.asunto } });
    return created;
  }, TX_OPTS);
}

async function accesoReunion(client: PrismaClient, id: string, restrict?: string) {
  const reunion = await repo.getEstado(id, client, { restrictToAsesorProfileId: restrict });
  if (!reunion) throw new NotFoundError("La reunión no existe.");
  return reunion;
}

export async function actualizarReunionCore(
  client: PrismaClient,
  input: { id: string; data: ReunionUpdateInput; actorUserId: string | null } & Restrict,
): Promise<void> {
  const reunion = await accesoReunion(client, input.id, input.restrictToAsesorProfileId);
  if (reunion.estado !== "PROGRAMADA") throw new ConflictError("Solo puede editarse una reunión programada.");
  const ubicacion = input.data.ubicacionEnlace ?? null;
  await validarModalidadYUbicacion(client, input.data.modalidadId, ubicacion);
  await validarResponsable(client, input.data.responsableUserId);

  await client.$transaction(async (tx) => {
    await repo.update(tx, input.id, {
      modalidadId: input.data.modalidadId,
      responsableUserId: input.data.responsableUserId ?? null,
      fecha: parseFechaObligatoria(input.data.fecha),
      asunto: input.data.asunto,
      descripcion: input.data.descripcion ?? null,
      ubicacionEnlace: ubicacion,
      proximaFecha: parseFechaOpcional(input.data.proximaFecha),
    });
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "Reunion", entityId: input.id, after: { asunto: input.data.asunto } });
  }, TX_OPTS);
}

export async function realizarReunionCore(
  client: PrismaClient,
  input: { id: string; resultado: string; proximaFecha?: string; actorUserId: string | null } & Restrict,
): Promise<void> {
  await accesoReunion(client, input.id, input.restrictToAsesorProfileId);
  await client.$transaction(async (tx) => {
    const count = await repo.setRealizada(tx, input.id, input.resultado, parseFechaOpcional(input.proximaFecha));
    if (count === 0) throw new ConflictError("La reunión no está programada o ya cambió de estado.");
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "Reunion", entityId: input.id, before: { estado: "PROGRAMADA" }, after: { estado: "REALIZADA" } });
  }, TX_OPTS);
}

export async function cancelarReunionCore(
  client: PrismaClient,
  input: { id: string; actorUserId: string | null } & Restrict,
): Promise<void> {
  await accesoReunion(client, input.id, input.restrictToAsesorProfileId);
  await client.$transaction(async (tx) => {
    const count = await repo.setCancelada(tx, input.id);
    if (count === 0) throw new ConflictError("La reunión no está programada o ya cambió de estado.");
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "Reunion", entityId: input.id, before: { estado: "PROGRAMADA" }, after: { estado: "CANCELADA" } });
  }, TX_OPTS);
}

export async function agregarParticipanteUsuarioCore(
  client: PrismaClient,
  input: { reunionId: string; userId: string; actorUserId: string | null } & Restrict,
): Promise<void> {
  const reunion = await accesoReunion(client, input.reunionId, input.restrictToAsesorProfileId);
  if (reunion.estado !== "PROGRAMADA") throw new ConflictError("Solo se editan participantes de una reunión programada.");
  if (!(await repo.findUsuarioActivo(input.userId, client))) throw new ValidationError("El usuario no existe o está inactivo.");
  try {
    await client.$transaction(async (tx) => {
      await repo.addParticipanteUsuario(tx, input.reunionId, input.userId);
      await recordAudit(tx, { actorUserId: input.actorUserId, action: "INSERT", entity: "ReunionUsuario", entityId: input.reunionId, after: { userId: input.userId } });
    }, TX_OPTS);
  } catch (error) {
    if (repo.isUniqueViolation(error)) throw new ConflictError("Ese usuario ya es participante de la reunión.");
    throw error;
  }
}

export async function agregarParticipanteContactoCore(
  client: PrismaClient,
  input: { reunionId: string; contactoId: string; actorUserId: string | null } & Restrict,
): Promise<void> {
  const reunion = await accesoReunion(client, input.reunionId, input.restrictToAsesorProfileId);
  if (reunion.estado !== "PROGRAMADA") throw new ConflictError("Solo se editan participantes de una reunión programada.");
  if (!(await repo.findContactoActivoEnColegio(input.contactoId, reunion.colegioId, client))) {
    throw new ValidationError("El contacto no pertenece a este colegio o está inactivo.");
  }
  try {
    await client.$transaction(async (tx) => {
      await repo.addParticipanteContacto(tx, input.reunionId, input.contactoId);
      await recordAudit(tx, { actorUserId: input.actorUserId, action: "INSERT", entity: "ReunionContacto", entityId: input.reunionId, after: { contactoId: input.contactoId } });
    }, TX_OPTS);
  } catch (error) {
    if (repo.isUniqueViolation(error)) throw new ConflictError("Ese contacto ya es participante de la reunión.");
    throw error;
  }
}

export async function quitarParticipanteUsuarioCore(
  client: PrismaClient,
  input: { participanteId: string; actorUserId: string | null } & Restrict,
): Promise<void> {
  const p = await repo.getParticipanteUsuario(input.participanteId, client);
  if (!p) throw new NotFoundError("El participante no existe.");
  const reunion = await accesoReunion(client, p.reunionId, input.restrictToAsesorProfileId);
  if (reunion.estado !== "PROGRAMADA") throw new ConflictError("Solo se editan participantes de una reunión programada.");
  await client.$transaction(async (tx) => {
    await repo.removeParticipanteUsuario(tx, input.participanteId);
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "DELETE", entity: "ReunionUsuario", entityId: input.participanteId });
  }, TX_OPTS);
}

export async function quitarParticipanteContactoCore(
  client: PrismaClient,
  input: { participanteId: string; actorUserId: string | null } & Restrict,
): Promise<void> {
  const p = await repo.getParticipanteContacto(input.participanteId, client);
  if (!p) throw new NotFoundError("El participante no existe.");
  const reunion = await accesoReunion(client, p.reunionId, input.restrictToAsesorProfileId);
  if (reunion.estado !== "PROGRAMADA") throw new ConflictError("Solo se editan participantes de una reunión programada.");
  await client.$transaction(async (tx) => {
    await repo.removeParticipanteContacto(tx, input.participanteId);
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "DELETE", entity: "ReunionContacto", entityId: input.participanteId });
  }, TX_OPTS);
}

// ===================== Wrappers públicos =====================

async function restriccionDe(actor: CurrentUser): Promise<string | undefined> {
  const r = await resolverRestriccionAsesor(actor);
  if (r === "none") throw new NotFoundError("El recurso no existe.");
  return r;
}

export async function listReuniones(colegioId: string): Promise<ReunionListItem[]> {
  const actor = await requirePermission("reuniones.ver");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const colegio = await findColegioAccesible(colegioId, prisma, { restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("El colegio no existe.");
  return repo.listByColegio(colegioId);
}

export async function getDatosFormularioReunion(): Promise<{
  modalidades: { id: string; nombre: string }[];
  usuarios: { id: string; name: string }[];
}> {
  await requirePermission("reuniones.gestionar");
  const [modalidades, usuarios] = await Promise.all([listModalidadesActivas(), repo.listUsuariosActivos()]);
  return { modalidades, usuarios };
}

export async function getReunionDetail(id: string): Promise<ReunionDetail> {
  const actor = await requirePermission("reuniones.ver");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const reunion = await repo.getById(id, prisma, { restrictToAsesorProfileId });
  if (!reunion) throw new NotFoundError("La reunión no existe.");
  return reunion;
}

export async function crearReunion(input: ReunionCreateInput): Promise<{ id: string }> {
  const actor = await requirePermission("reuniones.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  return crearReunionCore(prisma, { colegioId: input.colegioId, data: input, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function actualizarReunion(id: string, data: ReunionUpdateInput): Promise<void> {
  const actor = await requirePermission("reuniones.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await actualizarReunionCore(prisma, { id, data, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function realizarReunion(id: string, resultado: string, proximaFecha?: string): Promise<void> {
  const actor = await requirePermission("reuniones.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await realizarReunionCore(prisma, { id, resultado, proximaFecha, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function cancelarReunion(id: string): Promise<void> {
  const actor = await requirePermission("reuniones.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await cancelarReunionCore(prisma, { id, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function agregarParticipanteUsuario(reunionId: string, userId: string): Promise<void> {
  const actor = await requirePermission("reuniones.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await agregarParticipanteUsuarioCore(prisma, { reunionId, userId, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function agregarParticipanteContacto(reunionId: string, contactoId: string): Promise<void> {
  const actor = await requirePermission("reuniones.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await agregarParticipanteContactoCore(prisma, { reunionId, contactoId, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function quitarParticipanteUsuario(participanteId: string): Promise<void> {
  const actor = await requirePermission("reuniones.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await quitarParticipanteUsuarioCore(prisma, { participanteId, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function quitarParticipanteContacto(participanteId: string): Promise<void> {
  const actor = await requirePermission("reuniones.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await quitarParticipanteContactoCore(prisma, { participanteId, actorUserId: actor.id, restrictToAsesorProfileId });
}
