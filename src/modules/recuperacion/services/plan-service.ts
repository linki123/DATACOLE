import { prisma } from "@/lib/prisma";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/rbac";
import type { DbClient } from "@/lib/db";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { resolverRestriccionAsesor } from "@/modules/asesores/isolation";
import {
  findEstadoTareaById,
  listEstadosTareaActivos,
  listInduccionesActivas,
} from "@/modules/configuracion/repositories/recuperacion-config-repository";
import { promedioPonderado } from "@/modules/recuperacion/progreso";
import { esEstadoVigente, puedeTransicionar, type EstadoPlan } from "@/modules/recuperacion/estados";
import * as repo from "@/modules/recuperacion/repositories/plan-repository";
import type { PlanUpdateInput, TareaInput } from "@/modules/recuperacion/schemas/plan-schema";
import type { PlanDetail, PlanListItem } from "@/modules/recuperacion/types";

const TX_OPTS = { timeout: 10_000, maxWait: 5_000 } as const;
const NIVELES_CON_PLAN = new Set(["REGULAR", "CRITICO"]);

type Restrict = { restrictToAsesorProfileId?: string };

function parseFecha(value?: string): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

async function recomputeInduccion(tx: DbClient, planInduccionId: string): Promise<void> {
  const tareas = await repo.listTareasForProgreso(planInduccionId, tx);
  const progreso = promedioPonderado(tareas.map((t) => ({ valor: t.avance, peso: t.peso })));
  await repo.updateProgresoInduccion(tx, planInduccionId, progreso);
}

async function recomputePlan(tx: DbClient, planId: string): Promise<void> {
  const inducciones = await repo.listInduccionesForProgreso(planId, tx);
  const progreso = promedioPonderado(inducciones.map((i) => ({ valor: i.progreso, peso: i.peso })));
  await repo.updateProgresoPlan(tx, planId, progreso);
}

// ===================== Núcleos (parametrizados por cliente, sin auth) =====================

/** Crea un plan desde un diagnóstico FINALIZADO con nivel REGULAR o CRITICO. */
export async function crearPlanCore(
  client: PrismaClient,
  input: { diagnosticoId: string; actorUserId: string | null } & Restrict,
): Promise<{ id: string }> {
  const diag = await repo.findDiagnosticoParaPlan(input.diagnosticoId, client, {
    restrictToAsesorProfileId: input.restrictToAsesorProfileId,
  });
  if (!diag) throw new NotFoundError("El diagnóstico no existe.");
  if (diag.estado !== "FINALIZADO") throw new ConflictError("Solo se puede crear un plan desde un diagnóstico finalizado.");
  if (!diag.nivelCode || !NIVELES_CON_PLAN.has(diag.nivelCode)) {
    throw new ConflictError("Solo se genera un plan para diagnósticos con nivel Regular o Crítico.");
  }
  const vigente = await repo.findVigentePlanByDiagnostico(input.diagnosticoId, client);
  if (vigente) throw new ConflictError("Ya existe un plan activo asociado a este diagnóstico.");

  try {
    return await client.$transaction(async (tx) => {
      const created = await repo.createPlan(tx, {
        colegioId: diag.colegioId,
        diagnosticoId: diag.id,
        responsableUserId: input.actorUserId,
        objetivo: null,
        fechaObjetivo: null,
      });
      await recordAudit(tx, {
        actorUserId: input.actorUserId,
        action: "INSERT",
        entity: "PlanRecuperacion",
        entityId: created.id,
        after: { colegioId: diag.colegioId, diagnosticoId: diag.id, estado: "ABIERTO" },
      });
      return created;
    }, TX_OPTS);
  } catch (error) {
    // El índice único parcial protege contra duplicados activos bajo concurrencia.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("Ya existe un plan activo asociado a este diagnóstico.");
    }
    throw error;
  }
}

export async function agregarInduccionCore(
  client: PrismaClient,
  input: { planId: string; induccionId: string; actorUserId: string | null } & Restrict,
): Promise<{ id: string }> {
  const plan = await repo.getPlanAccesible(input.planId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!plan) throw new NotFoundError("El plan no existe.");
  if (!esEstadoVigente(plan.estado)) throw new ConflictError("El plan no admite cambios en su estado actual.");

  const template = await repo.getInduccionTemplate(input.induccionId, client);
  if (!template) throw new ValidationError("La inducción no existe o está inactiva.");

  const orden = await repo.countPlanInducciones(input.planId, client);

  return client.$transaction(async (tx) => {
    const created = await repo.addPlanInduccion(tx, {
      planId: input.planId,
      induccionId: template.id,
      code: template.code,
      nombre: template.nombre,
      orden,
      peso: 1,
      tareas: template.tareas,
    });
    await recomputeInduccion(tx, created.id);
    await recomputePlan(tx, input.planId);
    await recordAudit(tx, {
      actorUserId: input.actorUserId,
      action: "INSERT",
      entity: "PlanInduccion",
      entityId: created.id,
      after: { planId: input.planId, code: template.code, tareas: template.tareas.length },
    });
    return created;
  }, TX_OPTS);
}

export async function crearTareaCore(
  client: PrismaClient,
  input: { planInduccionId: string; actorUserId: string | null; data: TareaInput } & Restrict,
): Promise<{ id: string }> {
  const ind = await repo.getPlanInduccion(input.planInduccionId, client);
  if (!ind) throw new NotFoundError("La inducción del plan no existe.");
  const plan = await repo.getPlanAccesible(ind.planId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!plan) throw new NotFoundError("El plan no existe.");
  if (!esEstadoVigente(plan.estado)) throw new ConflictError("El plan no admite cambios en su estado actual.");
  if (input.data.estadoTareaId && !(await findEstadoTareaById(input.data.estadoTareaId, client))) {
    throw new ValidationError("El estado de tarea seleccionado no existe.");
  }

  const orden = await repo.nextTareaOrden(input.planInduccionId, client);
  return client.$transaction(async (tx) => {
    const created = await repo.createTarea(tx, {
      planInduccionId: input.planInduccionId,
      orden,
      titulo: input.data.titulo,
      descripcion: input.data.descripcion ?? null,
      peso: input.data.peso,
      estadoTareaId: input.data.estadoTareaId ?? null,
      responsableUserId: input.data.responsableUserId ?? null,
      acuerdos: input.data.acuerdos ?? null,
      proximaAccion: input.data.proximaAccion ?? null,
      proximaFecha: parseFecha(input.data.proximaFecha),
      observaciones: input.data.observaciones ?? null,
    });
    await recomputeInduccion(tx, input.planInduccionId);
    await recomputePlan(tx, ind.planId);
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "INSERT", entity: "TareaPlan", entityId: created.id, after: { planInduccionId: input.planInduccionId, titulo: input.data.titulo } });
    return created;
  }, TX_OPTS);
}

export async function actualizarTareaCore(
  client: PrismaClient,
  input: { tareaId: string; actorUserId: string | null; data: TareaInput } & Restrict,
): Promise<void> {
  const tarea = await repo.getTareaConPlan(input.tareaId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!tarea) throw new NotFoundError("La tarea no existe.");
  if (input.data.estadoTareaId && !(await findEstadoTareaById(input.data.estadoTareaId, client))) {
    throw new ValidationError("El estado de tarea seleccionado no existe.");
  }
  await client.$transaction(async (tx) => {
    await repo.updateTarea(tx, input.tareaId, {
      titulo: input.data.titulo,
      descripcion: input.data.descripcion ?? null,
      peso: input.data.peso,
      estadoTareaId: input.data.estadoTareaId ?? null,
      responsableUserId: input.data.responsableUserId ?? null,
      acuerdos: input.data.acuerdos ?? null,
      proximaAccion: input.data.proximaAccion ?? null,
      proximaFecha: parseFecha(input.data.proximaFecha),
      observaciones: input.data.observaciones ?? null,
    });
    await recomputeInduccion(tx, tarea.planInduccionId);
    await recomputePlan(tx, tarea.planId);
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "TareaPlan", entityId: input.tareaId, after: { titulo: input.data.titulo, peso: input.data.peso } });
  }, TX_OPTS);
}

export async function cambiarAvanceCore(
  client: PrismaClient,
  input: { tareaId: string; avance: number; actorUserId: string | null } & Restrict,
): Promise<void> {
  if (input.avance < 0 || input.avance > 100) throw new ValidationError("El avance debe estar entre 0 y 100.");
  const tarea = await repo.getTareaConPlan(input.tareaId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!tarea) throw new NotFoundError("La tarea no existe.");
  await client.$transaction(async (tx) => {
    await repo.setAvance(tx, input.tareaId, input.avance);
    await recomputeInduccion(tx, tarea.planInduccionId);
    await recomputePlan(tx, tarea.planId);
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "TareaPlan", entityId: input.tareaId, after: { avance: input.avance } });
  }, TX_OPTS);
}

export async function quitarTareaCore(
  client: PrismaClient,
  input: { tareaId: string; actorUserId: string | null } & Restrict,
): Promise<void> {
  const tarea = await repo.getTareaConPlan(input.tareaId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!tarea) throw new NotFoundError("La tarea no existe.");
  await client.$transaction(async (tx) => {
    await repo.softDeleteTarea(tx, input.tareaId);
    await recomputeInduccion(tx, tarea.planInduccionId);
    await recomputePlan(tx, tarea.planId);
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "SOFT_DELETE", entity: "TareaPlan", entityId: input.tareaId });
  }, TX_OPTS);
}

export async function quitarInduccionCore(
  client: PrismaClient,
  input: { planInduccionId: string; actorUserId: string | null } & Restrict,
): Promise<void> {
  const ind = await repo.getPlanInduccion(input.planInduccionId, client);
  if (!ind) throw new NotFoundError("La inducción del plan no existe.");
  const plan = await repo.getPlanAccesible(ind.planId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!plan) throw new NotFoundError("El plan no existe.");
  await client.$transaction(async (tx) => {
    await repo.softDeletePlanInduccion(tx, input.planInduccionId);
    await recomputePlan(tx, ind.planId);
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "SOFT_DELETE", entity: "PlanInduccion", entityId: input.planInduccionId });
  }, TX_OPTS);
}

export async function cambiarEstadoCore(
  client: PrismaClient,
  input: { planId: string; estado: EstadoPlan; actorUserId: string | null } & Restrict,
): Promise<void> {
  const plan = await repo.getPlanAccesible(input.planId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!plan) throw new NotFoundError("El plan no existe.");
  if (!puedeTransicionar(plan.estado, input.estado)) {
    throw new ConflictError(`Transición no permitida: ${plan.estado} → ${input.estado}.`);
  }
  const vigente = esEstadoVigente(input.estado);
  await client.$transaction(async (tx) => {
    await repo.setEstado(tx, input.planId, {
      estado: input.estado,
      vigente,
      cerradoAt: input.estado === "CERRADO" ? new Date() : undefined,
      canceladoAt: input.estado === "CANCELADO" ? new Date() : undefined,
      cerradoPorUserId: input.estado === "CERRADO" || input.estado === "CANCELADO" ? input.actorUserId : undefined,
    });
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "PlanRecuperacion", entityId: input.planId, before: { estado: plan.estado }, after: { estado: input.estado } });
  }, TX_OPTS);
}

// ===================== Wrappers públicos (autorización + aislamiento) =====================

async function restriccionDe(actor: CurrentUser): Promise<string | undefined> {
  const r = await resolverRestriccionAsesor(actor);
  if (r === "none") throw new NotFoundError("El recurso no existe.");
  return r;
}

export async function crearPlan(input: { diagnosticoId: string }): Promise<{ id: string }> {
  const actor = await requirePermission("recuperacion.crear");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  return crearPlanCore(prisma, { diagnosticoId: input.diagnosticoId, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function getPlanDetail(id: string): Promise<PlanDetail> {
  const actor = await requirePermission("recuperacion.ver");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const plan = await repo.getPlanById(id, prisma, { restrictToAsesorProfileId });
  if (!plan) throw new NotFoundError("El plan no existe.");
  // Resuelve nombres de responsables (los ids no son FK).
  const ids = [plan.responsableUserId, ...plan.inducciones.flatMap((i) => i.tareas.map((t) => t.responsableUserId))].filter(
    (x): x is string => Boolean(x),
  );
  const nombres = await repo.getUserNames(ids, prisma);
  plan.responsableNombre = plan.responsableUserId ? (nombres.get(plan.responsableUserId) ?? null) : null;
  for (const ind of plan.inducciones) {
    for (const t of ind.tareas) {
      t.responsableNombre = t.responsableUserId ? (nombres.get(t.responsableUserId) ?? null) : null;
    }
  }
  return plan;
}

export async function getResponsablesDisponibles(): Promise<{ id: string; name: string }[]> {
  await requirePermission("recuperacion.ver");
  return repo.listUsuariosActivos(prisma);
}

export async function getCatalogosParaPlan(): Promise<{
  estados: { id: string; nombre: string }[];
  inducciones: { id: string; nombre: string }[];
}> {
  await requirePermission("recuperacion.ver");
  const [estados, inducciones] = await Promise.all([listEstadosTareaActivos(), listInduccionesActivas()]);
  return { estados, inducciones };
}

export async function listPlanesPorColegio(colegioId: string): Promise<PlanListItem[]> {
  const actor = await requirePermission("recuperacion.ver");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  // Verifica acceso al colegio (aislamiento) reutilizando el diagnóstico-repo.
  const colegio = await prisma.colegio.findFirst({
    where: {
      id: colegioId,
      deletedAt: null,
      ...(restrictToAsesorProfileId
        ? { asignaciones: { some: { asesorProfileId: restrictToAsesorProfileId, activo: true, deletedAt: null } } }
        : {}),
    },
    select: { id: true },
  });
  if (!colegio) throw new NotFoundError("El colegio no existe.");
  return repo.listByColegio(colegioId, prisma);
}

export async function actualizarPlan(id: string, input: PlanUpdateInput): Promise<void> {
  const actor = await requirePermission("recuperacion.editar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const plan = await repo.getPlanAccesible(id, prisma, { restrictToAsesorProfileId });
  if (!plan) throw new NotFoundError("El plan no existe.");
  await prisma.$transaction(async (tx) => {
    await repo.updatePlanFields(tx, id, {
      responsableUserId: input.responsableUserId && input.responsableUserId !== "" ? input.responsableUserId : null,
      objetivo: input.objetivo ?? null,
      fechaObjetivo: parseFecha(input.fechaObjetivo),
      observaciones: input.observaciones ?? null,
    });
    await recordAudit(tx, { actorUserId: actor.id, action: "UPDATE", entity: "PlanRecuperacion", entityId: id, after: { objetivo: input.objetivo ?? null } });
  });
}

export async function cambiarEstadoPlan(id: string, estado: EstadoPlan): Promise<void> {
  const permiso = estado === "EN_PROGRESO" ? "recuperacion.editar" : "recuperacion.cerrar";
  const actor = await requirePermission(permiso);
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await cambiarEstadoCore(prisma, { planId: id, estado, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function agregarInduccion(planId: string, induccionId: string): Promise<void> {
  const actor = await requirePermission("recuperacion.editar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await agregarInduccionCore(prisma, { planId, induccionId, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function quitarInduccion(planInduccionId: string): Promise<void> {
  const actor = await requirePermission("recuperacion.editar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await quitarInduccionCore(prisma, { planInduccionId, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function crearTarea(planInduccionId: string, data: TareaInput): Promise<void> {
  const actor = await requirePermission("recuperacion.editar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await crearTareaCore(prisma, { planInduccionId, data, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function actualizarTarea(tareaId: string, data: TareaInput): Promise<void> {
  const actor = await requirePermission("recuperacion.editar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await actualizarTareaCore(prisma, { tareaId, data, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function cambiarAvance(tareaId: string, avance: number): Promise<void> {
  const actor = await requirePermission("recuperacion.editar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await cambiarAvanceCore(prisma, { tareaId, avance, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function quitarTarea(tareaId: string): Promise<void> {
  const actor = await requirePermission("recuperacion.editar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await quitarTareaCore(prisma, { tareaId, actorUserId: actor.id, restrictToAsesorProfileId });
}
