import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { hasPermission, type CurrentUser } from "@/lib/rbac";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { resolverRestriccionAsesor } from "@/modules/asesores/isolation";
import { listAsesores } from "@/modules/asesores/repositories/asesor-repository";
import { findColegioAccesible } from "@/modules/colegios/access";
import { findModalidadById, listModalidadesActivas } from "@/modules/configuracion/repositories/crm-config-repository";
import { puedeConfirmar, puedeReprogramar } from "@/modules/reuniones/estados-reunion";
import * as repo from "@/modules/reuniones/repositories/reunion-repository";
import { evaluarColegioTrasEvento } from "@/modules/diagnosticos/services/evolucion-service";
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
  input: { id: string; resultado: string; proximaFecha?: string; realizadaAt?: Date; actorUserId: string | null } & Restrict,
): Promise<void> {
  await accesoReunion(client, input.id, input.restrictToAsesorProfileId);
  await client.$transaction(async (tx) => {
    const realizadaAt = input.realizadaAt ?? new Date();
    const count = await repo.setRealizada(tx, input.id, input.resultado, parseFechaOpcional(input.proximaFecha), realizadaAt);
    if (count === 0) throw new ConflictError("La reunión no está programada o ya cambió de estado.");
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "Reunion", entityId: input.id, before: { estado: "PROGRAMADA" }, after: { estado: "REALIZADA", realizadaAt: realizadaAt.toISOString(), manual: Boolean(input.realizadaAt) } });
  }, TX_OPTS);
}

// --- Creación de reuniones desde el calendario (multi-asesor para jefatura) ---

export type EventoCalendarioInput = {
  colegioId: string;
  titulo: string;
  fecha: string;
  fin?: string;
  descripcion?: string;
  ubicacionEnlace?: string;
  planInduccionIds: string[];
  asignadosUserIds: string[];
  creadorUserId: string | null;
};

/**
 * Crea una reunión PROGRAMADA desde el calendario, una por asesor asignado (asignación
 * normalizada: cada asesor tiene su propio registro y, por tanto, su propio estado de
 * cumplimiento). Recordatorio automático de 60 min; sin resultado al agendar.
 */
export async function crearEventoCalendarioCore(client: PrismaClient, input: EventoCalendarioInput & Restrict): Promise<{ ids: string[] }> {
  const colegio = await findColegioAccesible(input.colegioId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("El colegio no existe o no tienes acceso.");
  const induccionIds = [...new Set(input.planInduccionIds)];
  if (induccionIds.length > 0) {
    const validas = await repo.contarInduccionesDelColegio(client, input.colegioId, induccionIds);
    if (validas !== induccionIds.length) throw new ValidationError("Una o más inducciones no pertenecen al plan de este colegio.");
  }
  const asignados = [...new Set(input.asignadosUserIds)].filter(Boolean);
  if (asignados.length === 0) throw new ValidationError("Indica al menos un asignado.");
  const fecha = parseFechaObligatoria(input.fecha);
  const fin = parseFechaOpcional(input.fin);
  // Asignación múltiple: las copias se enlazan por un id de grupo normalizado.
  const grupoCalendarioId = asignados.length > 1 ? randomUUID() : null;

  return client.$transaction(async (tx) => {
    const ids: string[] = [];
    for (const userId of asignados) {
      if (!(await repo.findUsuarioActivo(userId, tx))) throw new ValidationError("Un asignado no es un usuario activo.");
      const created = await repo.createEventoCalendario(tx, {
        colegioId: input.colegioId,
        responsableUserId: userId,
        fecha,
        fin,
        recordatorioMinutos: 60,
        asunto: input.titulo,
        descripcion: input.descripcion ?? null,
        ubicacionEnlace: input.ubicacionEnlace ?? null,
        grupoCalendarioId,
      });
      for (const pid of induccionIds) await repo.addInduccion(tx, created.id, pid);
      await recordAudit(tx, { actorUserId: input.creadorUserId, action: "INSERT", entity: "Reunion", entityId: created.id, after: { desdeCalendario: true, asignado: userId, inducciones: induccionIds.length } });
      ids.push(created.id);
    }
    return { ids };
  }, TX_OPTS);
}

/** Actualiza inicio/fin (mover o redimensionar). Mover (cambia el inicio) conserva el historial. */
export async function actualizarHorarioReunionCore(
  client: PrismaClient,
  input: { id: string; inicio: string; fin?: string; actorUserId: string | null } & Restrict,
): Promise<void> {
  const reunion = await repo.getFlujo(input.id, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!reunion) throw new NotFoundError("La reunión no existe.");
  if (!puedeReprogramar(reunion.estado)) throw new ConflictError("La reunión no puede modificarse en su estado actual.");
  const inicio = parseFechaObligatoria(input.inicio);
  const fin = parseFechaOpcional(input.fin);
  const movido = inicio.getTime() !== reunion.fecha.getTime();
  await client.$transaction(async (tx) => {
    if (movido) {
      await repo.crearReprogramacion(tx, { reunionId: input.id, fechaAnterior: reunion.fecha, fechaNueva: inicio, motivo: "Reprogramada desde el calendario", reprogramadaPorUserId: input.actorUserId });
    }
    const count = await repo.setHorario(tx, input.id, inicio, fin);
    if (count === 0) throw new ConflictError("La reunión no puede modificarse en su estado actual.");
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "Reunion", entityId: input.id, before: { fecha: reunion.fecha }, after: { fecha: inicio, fin, movido } });
  }, TX_OPTS);
}

// --- Edición de eventos del calendario (una asignación o todo el grupo) ---

export type EditarEventoData = {
  titulo: string;
  colegioId: string;
  descripcion?: string;
  ubicacionEnlace?: string;
  fecha: string;
  fin?: string;
  recordatorioMinutos?: number;
  planInduccionIds: string[];
};

/**
 * Edita los campos COMPARTIDOS (título, colegio, inducciones, horario, descripción, enlace,
 * recordatorio) de una asignación o de todo el grupo. NO sincroniza estado, resultado,
 * fecha real ni observaciones de ejecución (son individuales). El asesor solo edita su copia.
 */
export async function actualizarEventoCalendarioCore(
  client: PrismaClient,
  input: { id: string; data: EditarEventoData; alcance: "una" | "grupo"; actorUserId: string | null } & Restrict,
): Promise<{ actualizadas: number }> {
  const ref = await repo.getEstado(input.id, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!ref) throw new NotFoundError("La reunión no existe.");
  const colegio = await findColegioAccesible(input.data.colegioId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("El colegio no existe o no tienes acceso.");
  const induccionIds = [...new Set(input.data.planInduccionIds)];
  if (induccionIds.length > 0) {
    const validas = await repo.contarInduccionesDelColegio(client, input.data.colegioId, induccionIds);
    if (validas !== induccionIds.length) throw new ValidationError("Una o más inducciones no pertenecen al plan de este colegio.");
  }

  // El alcance "grupo" es exclusivo de jefatura (sin restricción); el asesor solo su copia.
  const alcance = input.restrictToAsesorProfileId ? "una" : input.alcance;
  let targets: { id: string }[];
  if (alcance === "grupo") {
    const grupo = await repo.getGrupoId(input.id, client);
    targets = grupo ? await repo.listGrupoEditable(grupo, client) : [{ id: ref.id }];
  } else {
    const ed = await repo.getEditable(input.id, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
    targets = ed ? [{ id: ed.id }] : [];
  }

  const fecha = parseFechaObligatoria(input.data.fecha);
  const fin = parseFechaOpcional(input.data.fin);
  let actualizadas = 0;
  await client.$transaction(async (tx) => {
    for (const t of targets) {
      const count = await repo.updateCamposCompartidos(tx, t.id, {
        asunto: input.data.titulo,
        colegioId: input.data.colegioId,
        descripcion: input.data.descripcion ?? null,
        ubicacionEnlace: input.data.ubicacionEnlace ?? null,
        fecha,
        fin,
        recordatorioMinutos: input.data.recordatorioMinutos ?? 60,
      });
      if (count === 0) continue;
      await repo.replaceInducciones(tx, t.id, induccionIds);
      await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "Reunion", entityId: t.id, after: { editadoDesdeCalendario: true, alcance, inducciones: induccionIds.length } });
      actualizadas++;
    }
  }, TX_OPTS);
  return { actualizadas };
}

export async function cancelarReunionCore(
  client: PrismaClient,
  input: { id: string; motivo: string; actorUserId: string | null } & Restrict,
): Promise<void> {
  const reunion = await accesoReunion(client, input.id, input.restrictToAsesorProfileId);
  if (!input.motivo.trim()) throw new ValidationError("Indica el motivo de la cancelación.");
  await client.$transaction(async (tx) => {
    const count = await repo.setCancelada(tx, input.id, input.motivo.trim());
    if (count === 0) throw new ConflictError("La reunión no puede cancelarse en su estado actual.");
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "Reunion", entityId: input.id, before: { estado: reunion.estado }, after: { estado: "CANCELADA", motivo: input.motivo.trim() } });
  }, TX_OPTS);
}

export async function confirmarReunionCore(
  client: PrismaClient,
  input: { id: string; observacion?: string; actorUserId: string | null } & Restrict,
): Promise<void> {
  const reunion = await accesoReunion(client, input.id, input.restrictToAsesorProfileId);
  if (!puedeConfirmar(reunion.estado)) throw new ConflictError("La reunión no puede confirmarse en su estado actual.");
  await client.$transaction(async (tx) => {
    const count = await repo.setConfirmada(tx, input.id, input.actorUserId, input.observacion?.trim() || null, new Date());
    if (count === 0) throw new ConflictError("La reunión no puede confirmarse en su estado actual.");
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "Reunion", entityId: input.id, before: { estado: reunion.estado }, after: { estado: "CONFIRMADA" } });
  }, TX_OPTS);
}

export async function reprogramarReunionCore(
  client: PrismaClient,
  input: { id: string; fechaNueva: string; motivo: string; actorUserId: string | null } & Restrict,
): Promise<void> {
  const reunion = await repo.getFlujo(input.id, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!reunion) throw new NotFoundError("La reunión no existe.");
  if (!puedeReprogramar(reunion.estado)) throw new ConflictError("La reunión no puede reprogramarse en su estado actual.");
  if (!input.motivo.trim()) throw new ValidationError("El motivo de la reprogramación es obligatorio.");
  const fechaNueva = parseFechaObligatoria(input.fechaNueva);
  await client.$transaction(async (tx) => {
    // Conserva la fecha anterior en el historial ANTES de actualizar (no se sobrescribe en silencio).
    await repo.crearReprogramacion(tx, { reunionId: input.id, fechaAnterior: reunion.fecha, fechaNueva, motivo: input.motivo.trim(), reprogramadaPorUserId: input.actorUserId });
    const count = await repo.setReprogramada(tx, input.id, fechaNueva);
    if (count === 0) throw new ConflictError("La reunión no puede reprogramarse en su estado actual.");
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "Reunion", entityId: input.id, before: { fecha: reunion.fecha }, after: { fecha: fechaNueva, reprogramada: true, motivo: input.motivo.trim() } });
  }, TX_OPTS);
}

// --- Participantes de reuniones (usuarios y contactos) ---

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

export async function realizarReunion(id: string, resultado: string, proximaFecha?: string, realizadaAt?: string): Promise<void> {
  const actor = await requirePermission("reuniones.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  // Fecha real manual: solo con permiso de asignación (jefatura) y validada (no futura).
  let realAt: Date | undefined;
  if (realizadaAt) {
    if (!hasPermission(actor, "actividades.asignar")) throw new ForbiddenError("No puedes fijar una fecha de realización manual.");
    const d = new Date(realizadaAt);
    if (Number.isNaN(d.getTime())) throw new ValidationError("La fecha de realización no es válida.");
    if (d.getTime() > Date.now() + 60_000) throw new ValidationError("La fecha de realización no puede ser futura.");
    realAt = d;
  }
  await realizarReunionCore(prisma, { id, resultado, proximaFecha, realizadaAt: realAt, actorUserId: actor.id, restrictToAsesorProfileId });
  // Evolución automática del diagnóstico (complementaria; no aborta la operación).
  const flujo = await repo.getFlujo(id, prisma);
  if (flujo) await evaluarColegioTrasEvento(flujo.colegioId, { actorUserId: actor.id, reunionId: id });
}

export async function actualizarEventoCalendario(id: string, data: EditarEventoData, alcance: "una" | "grupo"): Promise<{ actualizadas: number }> {
  const actor = await requirePermission("reuniones.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  return actualizarEventoCalendarioCore(prisma, { id, data, alcance, actorUserId: actor.id, restrictToAsesorProfileId });
}

export type EventoReunionEditable = {
  id: string;
  titulo: string;
  colegioId: string;
  descripcion: string | null;
  ubicacionEnlace: string | null;
  inicio: string;
  fin: string | null;
  recordatorioMinutos: number | null;
  planInduccionIds: string[];
  grupoCount: number;
  puedeGrupo: boolean;
};

/** Datos editables de una reunión del calendario (para precargar el formulario). */
export async function getEventoReunionEditable(id: string): Promise<EventoReunionEditable> {
  const actor = await requirePermission("agenda.ver");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const ed = await repo.getEditable(id, prisma, { restrictToAsesorProfileId });
  if (!ed) throw new NotFoundError("El evento no existe.");
  return {
    id: ed.id, titulo: ed.titulo, colegioId: ed.colegioId, descripcion: ed.descripcion,
    ubicacionEnlace: ed.ubicacionEnlace, inicio: ed.inicio.toISOString(), fin: ed.fin ? ed.fin.toISOString() : null,
    recordatorioMinutos: ed.recordatorioMinutos, planInduccionIds: ed.planInduccionIds, grupoCount: ed.grupoCount,
    puedeGrupo: !restrictToAsesorProfileId && Boolean(ed.grupoCalendarioId),
  };
}

/** Crea reuniones desde el calendario para uno, varios o todos los asesores (jefatura). */
export async function crearEventoCalendario(input: Omit<EventoCalendarioInput, "creadorUserId"> & { asignarATodos?: boolean }): Promise<{ ids: string[] }> {
  const actor = await requirePermission("reuniones.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const puedeAsignar = hasPermission(actor, "actividades.asignar");
  let asignados: string[];
  if (input.asignarATodos) {
    if (!puedeAsignar) throw new ForbiddenError("No puedes asignar a todos los asesores.");
    asignados = (await listAsesores()).filter((a) => a.isActive).map((a) => a.userId);
  } else {
    const pedidos = [...new Set(input.asignadosUserIds ?? [])];
    if (pedidos.length === 0) asignados = [actor.id];
    else if (!puedeAsignar && (pedidos.length !== 1 || pedidos[0] !== actor.id)) throw new ForbiddenError("Solo puedes crear actividades para ti.");
    else asignados = pedidos;
  }
  return crearEventoCalendarioCore(prisma, { ...input, asignadosUserIds: asignados, creadorUserId: actor.id, restrictToAsesorProfileId });
}

export async function actualizarHorarioReunion(id: string, inicio: string, fin?: string): Promise<void> {
  const actor = await requirePermission("reuniones.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await actualizarHorarioReunionCore(prisma, { id, inicio, fin, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function cancelarReunion(id: string, motivo: string): Promise<void> {
  const actor = await requirePermission("reuniones.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await cancelarReunionCore(prisma, { id, motivo, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function confirmarReunion(id: string, observacion?: string): Promise<void> {
  const actor = await requirePermission("reuniones.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await confirmarReunionCore(prisma, { id, observacion, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function reprogramarReunion(id: string, fechaNueva: string, motivo: string): Promise<void> {
  const actor = await requirePermission("reuniones.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await reprogramarReunionCore(prisma, { id, fechaNueva, motivo, actorUserId: actor.id, restrictToAsesorProfileId });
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
