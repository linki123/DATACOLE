import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { hasPermission, type CurrentUser } from "@/lib/rbac";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { resolverRestriccionAsesor } from "@/modules/asesores/isolation";
import { findColegioAccesible } from "@/modules/colegios/access";
import { listAsesores } from "@/modules/asesores/repositories/asesor-repository";
import * as repo from "@/modules/actividades/repositories/actividad-repository";
import type { ActualizarActividadInput, CrearActividadInput } from "@/modules/actividades/schemas/actividad-schema";
import type { ActividadDetalle, EstadoActividad } from "@/modules/actividades/types";

const TX_OPTS = { timeout: 10_000, maxWait: 5_000 } as const;
type Restrict = { restrictToAsesorProfileId?: string };

function parseFecha(value: string): Date {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new ValidationError("La fecha no es válida.");
  return d;
}
function parseFechaOpcional(value?: string): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Valida colegio (aislamiento) e inducciones (mismo colegio). */
async function validarColegioEInducciones(
  client: PrismaClient,
  colegioId: string | null,
  planInduccionIds: string[],
  restrictToAsesorProfileId?: string,
): Promise<void> {
  if (planInduccionIds.length > 0 && !colegioId) {
    throw new ValidationError("Para enlazar inducciones debes indicar el colegio.");
  }
  if (colegioId) {
    const colegio = await findColegioAccesible(colegioId, client, { restrictToAsesorProfileId });
    if (!colegio) throw new NotFoundError("El colegio no existe o no tienes acceso.");
  }
  if (planInduccionIds.length > 0 && colegioId) {
    const unicos = [...new Set(planInduccionIds)];
    const validas = await repo.contarInduccionesColegio(client, colegioId, unicos);
    if (validas !== unicos.length) throw new ValidationError("Una o más inducciones no pertenecen al plan de este colegio.");
  }
}

// ===================== Núcleos =====================

export async function crearActividadCore(
  client: PrismaClient,
  input: {
    titulo: string; descripcion: string | null; colegioId: string | null;
    prioridad: "BAJA" | "MEDIA" | "ALTA"; ubicacionEnlace: string | null; recordatorioMinutos: number | null;
    fechaProgramada: string; fin?: string; creadorUserId: string; asignadosUserIds: string[]; planInduccionIds: string[];
  } & Restrict,
): Promise<{ id: string }> {
  await validarColegioEInducciones(client, input.colegioId, input.planInduccionIds, input.restrictToAsesorProfileId);
  const asignadosValidos = await repo.filterActiveUserIds(input.asignadosUserIds, client);
  if (asignadosValidos.length === 0) throw new ValidationError("Indica al menos un asignado activo.");

  return client.$transaction(async (tx) => {
    const created = await repo.create(tx, {
      titulo: input.titulo, descripcion: input.descripcion, colegioId: input.colegioId, prioridad: input.prioridad,
      ubicacionEnlace: input.ubicacionEnlace, recordatorioMinutos: input.recordatorioMinutos,
      fechaProgramada: parseFecha(input.fechaProgramada), fin: parseFechaOpcional(input.fin), creadorUserId: input.creadorUserId,
      asignadosUserIds: asignadosValidos, planInduccionIds: [...new Set(input.planInduccionIds)],
    });
    await recordAudit(tx, { actorUserId: input.creadorUserId, action: "INSERT", entity: "ActividadPendiente", entityId: created.id, after: { titulo: input.titulo, asignados: asignadosValidos.length, colegioId: input.colegioId } });
    return created;
  }, TX_OPTS);
}

async function cargarConAcceso(client: PrismaClient, id: string, restrict: string | undefined, actorUserId: string) {
  const a = await repo.getForAccess(id, client);
  if (!a) throw new NotFoundError("La actividad no existe.");
  // Asesor (restrict definido): solo puede gestionar la actividad si la creó.
  if (restrict && a.creadorUserId !== actorUserId) throw new ForbiddenError("Solo puedes gestionar las actividades que creaste.");
  return a;
}

export async function actualizarActividadCore(
  client: PrismaClient,
  input: { id: string; data: ActualizarActividadInput; actorUserId: string } & Restrict,
): Promise<void> {
  await cargarConAcceso(client, input.id, input.restrictToAsesorProfileId, input.actorUserId);
  const colegioId = input.data.colegioId ?? null;
  await validarColegioEInducciones(client, colegioId, input.data.planInduccionIds, input.restrictToAsesorProfileId);
  await client.$transaction(async (tx) => {
    await repo.update(tx, input.id, {
      titulo: input.data.titulo, descripcion: input.data.descripcion ?? null, colegioId, prioridad: input.data.prioridad,
      ubicacionEnlace: input.data.ubicacionEnlace ?? null, recordatorioMinutos: input.data.recordatorioMinutos ?? null,
      fechaProgramada: parseFecha(input.data.fechaProgramada), fin: parseFechaOpcional(input.data.fin),
    });
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "ActividadPendiente", entityId: input.id, after: { titulo: input.data.titulo } });
  }, TX_OPTS);
}

/** Reprograma (mueve la fecha) conservando la anterior. No crea un evento adicional. */
export async function reprogramarActividadCore(
  client: PrismaClient,
  input: { id: string; fechaNueva: string; actorUserId: string } & Restrict,
): Promise<void> {
  const a = await cargarConAcceso(client, input.id, input.restrictToAsesorProfileId, input.actorUserId);
  const fechaNueva = parseFecha(input.fechaNueva);
  await client.$transaction(async (tx) => {
    await repo.setFechaProgramada(tx, input.id, a.fechaProgramada, fechaNueva);
    await repo.setReprogramadaParaAsignados(tx, input.id);
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "ActividadPendiente", entityId: input.id, before: { fecha: a.fechaProgramada }, after: { fecha: fechaNueva, reprogramada: true } });
  }, TX_OPTS);
}

/** Actualiza inicio/fin (mover o redimensionar en el calendario). Mover conserva la fecha anterior. */
export async function actualizarHorarioActividadCore(
  client: PrismaClient,
  input: { id: string; inicio: string; fin?: string; actorUserId: string } & Restrict,
): Promise<void> {
  const a = await cargarConAcceso(client, input.id, input.restrictToAsesorProfileId, input.actorUserId);
  const inicio = parseFecha(input.inicio);
  const fin = parseFechaOpcional(input.fin);
  const movido = inicio.getTime() !== a.fechaProgramada.getTime();
  await client.$transaction(async (tx) => {
    await repo.setHorario(tx, input.id, inicio, fin, movido ? a.fechaProgramada : undefined);
    if (movido) await repo.setReprogramadaParaAsignados(tx, input.id);
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "ActividadPendiente", entityId: input.id, before: { fecha: a.fechaProgramada }, after: { fecha: inicio, fin, movido } });
  }, TX_OPTS);
}

export async function eliminarActividadCore(client: PrismaClient, input: { id: string; actorUserId: string } & Restrict): Promise<void> {
  await cargarConAcceso(client, input.id, input.restrictToAsesorProfileId, input.actorUserId);
  await client.$transaction(async (tx) => {
    await repo.softDelete(tx, input.id);
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "SOFT_DELETE", entity: "ActividadPendiente", entityId: input.id });
  }, TX_OPTS);
}

/** Cambia el estado de la asignación del usuario indicado (estado individual). Idempotente. */
export async function marcarEstadoCore(client: PrismaClient, input: { actividadId: string; userId: string; estado: EstadoActividad; actorUserId: string }): Promise<void> {
  if (!(await repo.existeAsignacion(client, input.actividadId, input.userId))) {
    throw new NotFoundError("No tienes esta actividad asignada.");
  }
  await client.$transaction(async (tx) => {
    const count = await repo.setEstadoAsignacion(tx, input.actividadId, input.userId, input.estado);
    if (count === 0) throw new ConflictError("La actividad ya estaba en ese estado.");
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "ActividadAsignacion", entityId: input.actividadId, after: { userId: input.userId, estado: input.estado } });
  }, TX_OPTS);
}

// ===================== Wrappers públicos =====================

async function restriccionDe(actor: CurrentUser): Promise<string | undefined> {
  const r = await resolverRestriccionAsesor(actor);
  if (r === "none") throw new NotFoundError("El recurso no existe.");
  return r;
}

/** Resuelve los asignados respetando permisos (asesor: solo a sí mismo). */
async function resolverAsignados(actor: CurrentUser, input: Pick<CrearActividadInput, "asignadosUserIds" | "asignarATodos">): Promise<string[]> {
  const puedeAsignarOtros = hasPermission(actor, "actividades.asignar");
  if (input.asignarATodos) {
    if (!puedeAsignarOtros) throw new ForbiddenError("No puedes asignar a todos los asesores.");
    return (await listAsesores()).filter((a) => a.isActive).map((a) => a.userId);
  }
  const pedidos = [...new Set(input.asignadosUserIds)];
  if (pedidos.length === 0) return [actor.id];
  if (!puedeAsignarOtros && (pedidos.length !== 1 || pedidos[0] !== actor.id)) {
    throw new ForbiddenError("Solo puedes crear actividades para ti.");
  }
  return pedidos;
}

export async function crearActividad(input: CrearActividadInput): Promise<{ id: string }> {
  const actor = await requirePermission("actividades.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const asignadosUserIds = await resolverAsignados(actor, input);
  return crearActividadCore(prisma, {
    titulo: input.titulo, descripcion: input.descripcion ?? null, colegioId: input.colegioId ?? null, prioridad: input.prioridad,
    ubicacionEnlace: input.ubicacionEnlace ?? null, recordatorioMinutos: input.recordatorioMinutos ?? null,
    fechaProgramada: input.fechaProgramada, fin: input.fin, creadorUserId: actor.id,
    asignadosUserIds, planInduccionIds: input.planInduccionIds, restrictToAsesorProfileId,
  });
}

export async function actualizarActividad(id: string, data: ActualizarActividadInput): Promise<void> {
  const actor = await requirePermission("actividades.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await actualizarActividadCore(prisma, { id, data, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function reprogramarActividad(id: string, fechaNueva: string): Promise<void> {
  const actor = await requirePermission("actividades.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await reprogramarActividadCore(prisma, { id, fechaNueva, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function eliminarActividad(id: string): Promise<void> {
  const actor = await requirePermission("actividades.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await eliminarActividadCore(prisma, { id, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function actualizarHorarioActividad(id: string, inicio: string, fin?: string): Promise<void> {
  const actor = await requirePermission("actividades.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await actualizarHorarioActividadCore(prisma, { id, inicio, fin, actorUserId: actor.id, restrictToAsesorProfileId });
}

/** El actor cambia el estado de SU propia asignación (no afecta a los demás asignados). */
export async function marcarEstadoActividad(actividadId: string, estado: EstadoActividad): Promise<void> {
  const actor = await requirePermission("actividades.gestionar");
  await marcarEstadoCore(prisma, { actividadId, userId: actor.id, estado, actorUserId: actor.id });
}

export async function getActividadDetalle(id: string): Promise<ActividadDetalle> {
  const actor = await requirePermission("agenda.ver");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const detalle = await repo.getDetalle(id, prisma);
  if (!detalle) throw new NotFoundError("La actividad no existe.");
  // Aislamiento: el asesor solo accede si es asignado o creador.
  if (restrictToAsesorProfileId) {
    const esSuyo = detalle.creadorUserId === actor.id || detalle.asignaciones.some((a) => a.userId === actor.id);
    if (!esSuyo) throw new NotFoundError("La actividad no existe.");
  }
  return detalle;
}

/** Datos del formulario de creación del calendario: colegios accesibles, asesores y permisos por tipo. */
export async function getDatosFormularioActividad(): Promise<{
  colegios: { id: string; nombre: string }[];
  asesores: { userId: string; nombre: string }[];
  puedeAsignarOtros: boolean;
  puedePendientes: boolean;
  puedeReuniones: boolean;
}> {
  const actor = await requirePermission("agenda.ver");
  const restrict = await restriccionDe(actor);
  const puedeAsignarOtros = hasPermission(actor, "actividades.asignar");
  const puedePendientes = hasPermission(actor, "actividades.gestionar");
  const puedeReuniones = hasPermission(actor, "reuniones.gestionar");
  const colegios = await prisma.colegio.findMany({
    where: { deletedAt: null, ...(restrict ? { asignaciones: { some: { asesorProfileId: restrict, activo: true, deletedAt: null } } } : {}) },
    select: { id: true, nombre: true }, orderBy: { nombre: "asc" }, take: 500,
  });
  const asesores = puedeAsignarOtros ? (await listAsesores()).filter((a) => a.isActive).map((a) => ({ userId: a.userId, nombre: a.name })) : [];
  return { colegios, asesores, puedeAsignarOtros, puedePendientes, puedeReuniones };
}

/** Inducciones del colegio para enlazar (valida acceso al colegio). */
export async function getInduccionesDeColegio(colegioId: string): Promise<{ id: string; nombre: string }[]> {
  const actor = await requirePermission("agenda.ver");
  const restrict = await restriccionDe(actor);
  const colegio = await findColegioAccesible(colegioId, prisma, { restrictToAsesorProfileId: restrict });
  if (!colegio) throw new NotFoundError("El colegio no existe.");
  return repo.listInduccionesColegio(colegioId, prisma);
}
