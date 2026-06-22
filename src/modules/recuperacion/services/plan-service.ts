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
  listInduccionesActivasConTareas,
} from "@/modules/configuracion/repositories/recuperacion-config-repository";
import { buildPaginatedResult, normalizePagination, toSkipTake, type PaginatedResult, type PaginationInput } from "@/lib/pagination";
import { promedioPonderado } from "@/modules/recuperacion/progreso";
import { esEstadoVigente, puedeTransicionar, type EstadoPlan } from "@/modules/recuperacion/estados";
import { estadoInduccion, reporteMinimoValido } from "@/modules/recuperacion/induccion-estado";
import * as repo from "@/modules/recuperacion/repositories/plan-repository";
import * as reporteRepo from "@/modules/recuperacion/repositories/reporte-induccion-repository";
import type { PlanUpdateInput, TareaInput, TareaOperativaInput } from "@/modules/recuperacion/schemas/plan-schema";
import type {
  InduccionResumen,
  MatrizColumnaInduccion,
  MatrizFila,
  MatrizFiltros,
  MatrizSortField,
  PlanDetail,
  PlanListItem,
  PlanResumen,
} from "@/modules/recuperacion/types";

const TX_OPTS = { timeout: 10_000, maxWait: 5_000 } as const;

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

/**
 * Genera/asegura el plan del colegio DENTRO de la transacción recibida. Lo usan el
 * ALTA DEL COLEGIO (diagnosticoId = null) y la finalización del diagnóstico (enlaza
 * el último diagnóstico). Idempotente por colegio: si ya existe un plan activo, NO
 * crea otro; si llega un diagnóstico lo enlaza como **seguimiento** (sin tocar el
 * progreso ni el historial). Al crear copia TODAS las inducciones oficiales activas
 * (+ tareas) como snapshots y fija como responsable al asesor con asignación activa.
 */
export async function generarPlanEnTx(
  tx: DbClient,
  input: { colegioId: string; diagnosticoId: string | null; nivelCode: string | null; actorUserId: string | null },
): Promise<{ planId: string; creado: boolean }> {
  const activo = await repo.findActivePlanByColegio(input.colegioId, tx);
  if (activo) {
    // El colegio ya tiene plan; un diagnóstico nuevo solo se ENLAZA (seguimiento).
    if (input.diagnosticoId) await repo.linkDiagnostico(tx, activo.id, input.diagnosticoId);
    await recordAudit(tx, {
      actorUserId: input.actorUserId,
      action: "UPDATE",
      entity: "PlanRecuperacion",
      entityId: activo.id,
      after: { seguimiento: true, diagnosticoId: input.diagnosticoId, nivelCode: input.nivelCode },
    });
    return { planId: activo.id, creado: false };
  }

  const responsableUserId = await repo.findResponsableAsesorDeColegio(input.colegioId, tx);
  const inducciones = await listInduccionesActivasConTareas(tx);
  const plan = await repo.createPlan(tx, {
    colegioId: input.colegioId,
    diagnosticoId: input.diagnosticoId,
    responsableUserId,
    objetivo: null,
    fechaObjetivo: null,
  });
  let orden = 0;
  for (const ind of inducciones) {
    const pi = await repo.addPlanInduccion(tx, {
      planId: plan.id,
      induccionId: ind.id,
      code: ind.code,
      nombre: ind.nombre,
      descripcion: ind.descripcion,
      orden: orden++,
      peso: 1,
      tareas: ind.tareas.map((t) => ({ titulo: t.titulo, descripcion: t.descripcion, orden: t.orden, peso: t.peso })),
    });
    await recomputeInduccion(tx, pi.id);
  }
  await recomputePlan(tx, plan.id);
  await recordAudit(tx, {
    actorUserId: input.actorUserId,
    action: "INSERT",
    entity: "PlanRecuperacion",
    entityId: plan.id,
    after: { colegioId: input.colegioId, diagnosticoId: input.diagnosticoId, nivelCode: input.nivelCode, responsableUserId, inducciones: inducciones.length, generadoAuto: true },
  });
  return { planId: plan.id, creado: true };
}

/**
 * Asegura (idempotente) el plan de un colegio: lo crea si falta, copiando las
 * inducciones oficiales y fijando al asesor activo. Protege contra dobles creaciones
 * concurrentes con el índice único parcial por colegio. Pensado para el ALTA del
 * colegio y para la reparación de datos existentes (diagnosticoId = null).
 */
export async function asegurarPlanColegioEnTx(
  client: PrismaClient,
  input: { colegioId: string; actorUserId: string | null },
): Promise<{ id: string; creado: boolean }> {
  try {
    const r = await client.$transaction(
      (tx) => generarPlanEnTx(tx, { colegioId: input.colegioId, diagnosticoId: null, nivelCode: null, actorUserId: input.actorUserId }),
      TX_OPTS,
    );
    return { id: r.planId, creado: r.creado };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      // Otra operación concurrente ya creó el plan; se devuelve el existente.
      const activo = await repo.findActivePlanByColegio(input.colegioId, client);
      if (activo) return { id: activo.id, creado: false };
      throw new ConflictError("El colegio ya tiene un plan de recuperación activo.");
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

/** Actualiza SOLO los campos operativos de una tarea (no toca título/descripción/peso/orden). */
export async function actualizarTareaOperativaCore(
  client: PrismaClient,
  input: { tareaId: string; actorUserId: string | null; data: TareaOperativaInput } & Restrict,
): Promise<void> {
  const tarea = await repo.getTareaConPlan(input.tareaId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!tarea) throw new NotFoundError("La tarea no existe.");
  if (input.data.estadoTareaId && !(await findEstadoTareaById(input.data.estadoTareaId, client))) {
    throw new ValidationError("El estado de tarea seleccionado no existe.");
  }
  await client.$transaction(async (tx) => {
    await repo.updateTareaOperativa(tx, input.tareaId, {
      estadoTareaId: input.data.estadoTareaId ?? null,
      responsableUserId: input.data.responsableUserId ?? null,
      acuerdos: input.data.acuerdos ?? null,
      proximaAccion: input.data.proximaAccion ?? null,
      proximaFecha: parseFecha(input.data.proximaFecha),
      observaciones: input.data.observaciones ?? null,
    });
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "TareaPlan", entityId: input.tareaId, after: { operativo: true } });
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
  // Cierre formal (jefatura): exige TODAS las inducciones completadas (100% + reporte mínimo válido).
  if (input.estado === "CERRADO") {
    const inds = await repo.listInduccionesIdProgreso(input.planId, client);
    if (inds.length === 0) throw new ConflictError("El plan no tiene inducciones; no puede cerrarse.");
    const reportes = await reporteRepo.latestReportesPorInducciones(inds.map((i) => i.id), client);
    const incompletas = inds.filter((i) => i.progreso < 100 || !reporteMinimoValido(reportes.get(i.id)?.min ?? null));
    if (incompletas.length > 0) {
      throw new ConflictError(`No se puede cerrar el plan: ${incompletas.length} inducción(es) sin completar (requieren 100% y reporte mínimo válido).`);
    }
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

/**
 * Reparación idempotente de datos existentes. (1) Crea el plan a los colegios que aún
 * no tienen uno (asignando al asesor activo). (2) Agrega a cada plan vigente las
 * inducciones oficiales activas que falten (copiando sus tareas). No duplica planes,
 * inducciones ni tareas; no sobreescribe avances ni elimina históricos. Audita.
 */
export async function repararPlanesIncompletosCore(
  client: PrismaClient,
  actorUserId: string | null,
): Promise<{ planesRevisados: number; planesReparados: number; induccionesAgregadas: number; planesCreados: number }> {
  // (1) Colegios sin plan vigente → crear el plan (idempotente, concurrencia segura).
  const sinPlan = await repo.listColegiosSinPlanActivo(client);
  let planesCreados = 0;
  for (const colegioId of sinPlan) {
    const r = await asegurarPlanColegioEnTx(client, { colegioId, actorUserId });
    if (r.creado) planesCreados++;
  }

  // (2) Planes vigentes con inducciones oficiales faltantes → completarlas.
  const oficiales = await listInduccionesActivasConTareas(client);
  const planes = await repo.listPlanesVigentesConCodigos(client);
  let planesReparados = 0;
  let induccionesAgregadas = 0;
  for (const plan of planes) {
    const existentes = new Set(plan.inducciones.map((i) => i.code));
    const faltantes = oficiales.filter((o) => !existentes.has(o.code));
    if (faltantes.length === 0) continue;
    await client.$transaction(async (tx) => {
      let orden = plan.inducciones.length;
      for (const ind of faltantes) {
        const pi = await repo.addPlanInduccion(tx, {
          planId: plan.id,
          induccionId: ind.id,
          code: ind.code,
          nombre: ind.nombre,
          descripcion: ind.descripcion,
          orden: orden++,
          peso: 1,
          tareas: ind.tareas.map((t) => ({ titulo: t.titulo, descripcion: t.descripcion, orden: t.orden, peso: t.peso })),
        });
        await recomputeInduccion(tx, pi.id);
      }
      await recomputePlan(tx, plan.id);
      await recordAudit(tx, { actorUserId, action: "UPDATE", entity: "PlanRecuperacion", entityId: plan.id, after: { reparado: true, induccionesAgregadas: faltantes.length } });
    }, TX_OPTS);
    planesReparados++;
    induccionesAgregadas += faltantes.length;
  }
  return { planesRevisados: planes.length, planesReparados, induccionesAgregadas, planesCreados };
}

// ===================== Wrappers públicos (autorización + aislamiento) =====================

async function restriccionDe(actor: CurrentUser): Promise<string | undefined> {
  const r = await resolverRestriccionAsesor(actor);
  if (r === "none") throw new NotFoundError("El recurso no existe.");
  return r;
}

/** Plan ACTIVO del colegio (para enlazar desde el diagnóstico recién finalizado). */
export async function getPlanActivoColegio(colegioId: string): Promise<{ id: string } | null> {
  const actor = await requirePermission("recuperacion.ver");
  const restrict = await restriccionDe(actor);
  // Verifica acceso al colegio (aislamiento del asesor).
  const colegio = await prisma.colegio.findFirst({
    where: { id: colegioId, deletedAt: null, ...(restrict ? { asignaciones: { some: { asesorProfileId: restrict, activo: true, deletedAt: null } } } : {}) },
    select: { id: true },
  });
  if (!colegio) return null;
  return repo.findActivePlanByColegio(colegioId, prisma);
}

/** Reparación idempotente de datos existentes: solo administración. */
export async function repararPlanesIncompletos(): Promise<{ planesRevisados: number; planesReparados: number; induccionesAgregadas: number; planesCreados: number }> {
  const actor = await requirePermission("configuracion.gestionar");
  return repararPlanesIncompletosCore(prisma, actor.id);
}

export async function getPlanDetail(id: string): Promise<PlanDetail> {
  const actor = await requirePermission("recuperacion.ver");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const plan = await repo.getPlanById(id, prisma, { restrictToAsesorProfileId });
  if (!plan) throw new NotFoundError("El plan no existe.");
  // El responsable SIEMPRE es el asesor con asignación activa del colegio (vivo), no un campo editable.
  const responsableUserId = await repo.findResponsableAsesorDeColegio(plan.colegioId, prisma);
  plan.responsableUserId = responsableUserId;
  const ids = [responsableUserId, ...plan.inducciones.flatMap((i) => i.tareas.map((t) => t.responsableUserId))].filter(
    (x): x is string => Boolean(x),
  );
  const nombres = await repo.getUserNames(ids, prisma);
  plan.responsableNombre = responsableUserId ? (nombres.get(responsableUserId) ?? null) : null;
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

export type PlanDetalle = { plan: PlanDetail; inducciones: InduccionResumen[]; resumen: PlanResumen };

/**
 * Detalle del plan enriquecido: por cada inducción, su estado consciente del reporte
 * (último reporte + evidencia mínima) y el resumen del plan (completadas/en proceso/
 * pendientes/vencidas). El progreso sigue siendo el del servidor (no se recalcula).
 */
export async function getPlanDetalle(id: string): Promise<PlanDetalle> {
  const actor = await requirePermission("recuperacion.ver");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const plan = await repo.getPlanById(id, prisma, { restrictToAsesorProfileId });
  if (!plan) throw new NotFoundError("El plan no existe.");

  // Responsable vivo = asesor con asignación activa del colegio (no editable en el plan).
  const responsableUserId = await repo.findResponsableAsesorDeColegio(plan.colegioId, prisma);
  plan.responsableUserId = responsableUserId;
  const ids = [responsableUserId, ...plan.inducciones.flatMap((i) => i.tareas.map((t) => t.responsableUserId))].filter((x): x is string => Boolean(x));
  const nombres = await repo.getUserNames(ids, prisma);
  plan.responsableNombre = responsableUserId ? (nombres.get(responsableUserId) ?? null) : null;
  for (const ind of plan.inducciones) {
    for (const t of ind.tareas) t.responsableNombre = t.responsableUserId ? (nombres.get(t.responsableUserId) ?? null) : null;
  }

  const ahora = new Date();
  const reportes = await reporteRepo.latestReportesPorInducciones(plan.inducciones.map((i) => i.id), prisma);
  const inducciones: InduccionResumen[] = plan.inducciones.map((ind) => {
    const rep = reportes.get(ind.id) ?? null;
    const tareasCompletadas = ind.tareas.filter((t) => t.avance >= 100).length;
    const proximaTarea = ind.tareas
      .filter((t) => t.avance < 100 && t.proximaFecha)
      .map((t) => t.proximaFecha as Date)
      .sort((a, b) => a.getTime() - b.getTime())[0] ?? null;
    const proximaFecha = rep?.proximaFecha ?? proximaTarea;
    const estado = estadoInduccion({ progreso: ind.progreso, reporte: rep?.min ?? null, proximaFecha, ahora });
    return { id: ind.id, code: ind.code, nombre: ind.nombre, progreso: ind.progreso, estado, proximaFecha, tareasCompletadas, tareasTotal: ind.tareas.length };
  });
  const resumen: PlanResumen = {
    avanceGeneral: plan.progreso,
    completadas: inducciones.filter((i) => i.estado === "COMPLETADA").length,
    enProceso: inducciones.filter((i) => i.estado === "EN_PROGRESO").length,
    pendientes: inducciones.filter((i) => i.estado === "PENDIENTE").length,
    vencidas: inducciones.filter((i) => i.estado === "VENCIDA").length,
  };
  return { plan, inducciones, resumen };
}

export type MatrizResultado = {
  columnas: MatrizColumnaInduccion[];
  pagina: PaginatedResult<MatrizFila>;
  resumen: repo.MatrizResumen;
};

/**
 * Vista consolidada (matriz de seguimiento). Reutiliza el progreso PERSISTIDO por
 * el servidor (no recalcula) y respeta el aislamiento del asesor. Las columnas son
 * las inducciones del catálogo activo; una inducción ausente en el plan se muestra
 * como "No agregada".
 */
export async function getMatrizRecuperacion(input: {
  filtros: MatrizFiltros;
  sort: { field: MatrizSortField; dir: "asc" | "desc" };
  pagination: PaginationInput;
}): Promise<MatrizResultado> {
  const actor = await requirePermission("recuperacion.ver");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const pagination = normalizePagination(input.pagination);
  const { skip, take } = toSkipTake(pagination);
  const ahora = new Date();

  const [columnas, { items, total }, resumen] = await Promise.all([
    listInduccionesActivas(),
    repo.listMatrizSeguimiento(prisma, { filtros: input.filtros, sort: input.sort, skip, take, ahora }, { restrictToAsesorProfileId }),
    repo.matrizResumen(prisma, ahora, { restrictToAsesorProfileId }),
  ]);

  // Resuelve nombres de responsables en lote (los ids no son FK).
  const nombres = await repo.getUserNames(items.map((i) => i.responsableUserId).filter((x): x is string => Boolean(x)), prisma);
  for (const fila of items) {
    fila.responsableNombre = fila.responsableUserId ? (nombres.get(fila.responsableUserId) ?? null) : null;
  }

  return {
    columnas: columnas.map((c) => ({ id: c.id, code: c.code, nombre: c.nombre })),
    pagina: buildPaginatedResult(items, total, pagination),
    resumen,
  };
}

/** Catálogos para los filtros de la matriz, según el alcance del usuario. */
export async function getMatrizFiltrosOpciones(): Promise<{
  global: boolean;
  colegios: { id: string; nombre: string }[];
  asesores: { id: string; nombre: string }[];
  inducciones: { id: string; nombre: string }[];
}> {
  const actor = await requirePermission("recuperacion.ver");
  const restrict = await restriccionDe(actor);
  const global = !restrict;
  const [inducciones, colegios, asesoresRaw] = await Promise.all([
    listInduccionesActivas(),
    prisma.colegio.findMany({
      where: { deletedAt: null, ...(restrict ? { asignaciones: { some: { asesorProfileId: restrict, activo: true, deletedAt: null } } } : {}) },
      select: { id: true, nombre: true },
      orderBy: { nombre: "asc" },
      take: 500,
    }),
    global
      ? prisma.asesorProfile.findMany({
          where: { deletedAt: null, user: { isActive: true, deletedAt: null } },
          select: { id: true, user: { select: { name: true } } },
          orderBy: { user: { name: "asc" } },
        })
      : Promise.resolve([]),
  ]);
  return {
    global,
    colegios,
    asesores: asesoresRaw.map((a) => ({ id: a.id, nombre: a.user.name })),
    inducciones: inducciones.map((i) => ({ id: i.id, nombre: i.nombre })),
  };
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
  // El responsable NO se cambia aquí (solo jefatura vía cambiarResponsablePlan).
  await prisma.$transaction(async (tx) => {
    await repo.updatePlanFields(tx, id, {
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

// Operaciones ESTRUCTURALES (jefatura/administración): no disponibles para el ASESOR.
export async function quitarInduccion(planInduccionId: string): Promise<void> {
  const actor = await requirePermission("recuperacion.estructura");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await quitarInduccionCore(prisma, { planInduccionId, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function crearTarea(planInduccionId: string, data: TareaInput): Promise<void> {
  const actor = await requirePermission("recuperacion.estructura");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await crearTareaCore(prisma, { planInduccionId, data, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function actualizarTarea(tareaId: string, data: TareaInput): Promise<void> {
  const actor = await requirePermission("recuperacion.estructura");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await actualizarTareaCore(prisma, { tareaId, data, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function quitarTarea(tareaId: string): Promise<void> {
  const actor = await requirePermission("recuperacion.estructura");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await quitarTareaCore(prisma, { tareaId, actorUserId: actor.id, restrictToAsesorProfileId });
}

// Operaciones OPERATIVAS (ejecución): el ASESOR sí puede.
export async function actualizarTareaOperativa(tareaId: string, data: TareaOperativaInput): Promise<void> {
  const actor = await requirePermission("recuperacion.editar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await actualizarTareaOperativaCore(prisma, { tareaId, data, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function cambiarAvance(tareaId: string, avance: number): Promise<void> {
  const actor = await requirePermission("recuperacion.editar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await cambiarAvanceCore(prisma, { tareaId, avance, actorUserId: actor.id, restrictToAsesorProfileId });
}
