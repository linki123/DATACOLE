import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import type { DbClient } from "@/lib/db";
import { estadoInduccion } from "@/modules/recuperacion/induccion-estado";
import { latestReportesPorInducciones } from "@/modules/recuperacion/repositories/reporte-induccion-repository";
import type { EstadoPlan } from "@/modules/recuperacion/estados";
import type {
  EvidenciaItem,
  InduccionInstanciaItem,
  MatrizCeldaInduccion,
  MatrizFila,
  MatrizFiltros,
  MatrizSortField,
  PlanDetail,
  PlanListItem,
  TareaItem,
} from "@/modules/recuperacion/types";

type Restrict = { restrictToAsesorProfileId?: string };

function colegioAssignedWhere(opts?: Restrict) {
  return opts?.restrictToAsesorProfileId
    ? { asignaciones: { some: { asesorProfileId: opts.restrictToAsesorProfileId, activo: true, deletedAt: null } } }
    : {};
}

// --------- Diagnóstico de origen ---------

export async function findDiagnosticoParaPlan(
  diagnosticoId: string,
  db: DbClient = prisma,
  opts?: Restrict,
): Promise<{ id: string; colegioId: string; colegioNombre: string; estado: "BORRADOR" | "FINALIZADO"; nivelCode: string | null } | null> {
  const d = await db.diagnostico.findFirst({
    where: {
      id: diagnosticoId,
      deletedAt: null,
      ...(opts?.restrictToAsesorProfileId ? { colegio: colegioAssignedWhere(opts) } : {}),
    },
    select: { id: true, colegioId: true, estado: true, nivelCode: true, colegio: { select: { nombre: true } } },
  });
  if (!d) return null;
  return { id: d.id, colegioId: d.colegioId, colegioNombre: d.colegio.nombre, estado: d.estado, nivelCode: d.nivelCode };
}

// --------- Plan ---------

export async function findVigentePlanByDiagnostico(diagnosticoId: string, db: DbClient = prisma): Promise<{ id: string } | null> {
  return db.planRecuperacion.findFirst({ where: { diagnosticoId, vigente: true }, select: { id: true } });
}

export async function createPlan(
  db: DbClient,
  data: { colegioId: string; diagnosticoId: string | null; responsableUserId: string | null; objetivo: string | null; fechaObjetivo: Date | null },
): Promise<{ id: string }> {
  return db.planRecuperacion.create({
    data: {
      colegioId: data.colegioId,
      diagnosticoId: data.diagnosticoId,
      responsableUserId: data.responsableUserId,
      objetivo: data.objetivo,
      fechaObjetivo: data.fechaObjetivo,
      // El plan nace operativo: se trabaja desde el alta del colegio (sin apertura manual).
      estado: "EN_PROGRESO",
      vigente: true,
    },
    select: { id: true },
  });
}

export async function getPlanAccesible(
  id: string,
  db: DbClient = prisma,
  opts?: Restrict,
): Promise<{ id: string; colegioId: string; estado: EstadoPlan } | null> {
  return db.planRecuperacion.findFirst({
    where: { id, deletedAt: null, ...(opts?.restrictToAsesorProfileId ? { colegio: colegioAssignedWhere(opts) } : {}) },
    select: { id: true, colegioId: true, estado: true },
  });
}

export async function updatePlanFields(
  db: DbClient,
  id: string,
  data: { objetivo: string | null; fechaObjetivo: Date | null; observaciones: string | null },
): Promise<void> {
  await db.planRecuperacion.update({ where: { id }, data });
}

export async function setEstado(
  db: DbClient,
  id: string,
  data: { estado: EstadoPlan; vigente: boolean; cerradoAt?: Date | null; canceladoAt?: Date | null; cerradoPorUserId?: string | null },
): Promise<void> {
  await db.planRecuperacion.update({ where: { id }, data });
}

export async function updateProgresoPlan(db: DbClient, id: string, progreso: number): Promise<void> {
  await db.planRecuperacion.update({ where: { id }, data: { progreso } });
}

// --------- Inducciones (instancia) ---------

export async function getInduccionTemplate(
  induccionId: string,
  db: DbClient = prisma,
): Promise<{ id: string; code: string; nombre: string; tareas: { titulo: string; descripcion: string | null; orden: number; peso: number }[] } | null> {
  const i = await db.induccion.findFirst({
    where: { id: induccionId, activo: true, deletedAt: null },
    select: {
      id: true,
      code: true,
      nombre: true,
      tareas: { where: { deletedAt: null }, select: { titulo: true, descripcion: true, orden: true, peso: true }, orderBy: { orden: "asc" } },
    },
  });
  return i;
}

export async function countPlanInducciones(planId: string, db: DbClient = prisma): Promise<number> {
  return db.planInduccion.count({ where: { planId, deletedAt: null } });
}

export async function addPlanInduccion(
  db: DbClient,
  data: {
    planId: string;
    induccionId: string;
    code: string;
    nombre: string;
    descripcion?: string | null;
    orden: number;
    peso: number;
    tareas: { titulo: string; descripcion: string | null; orden: number; peso: number }[];
  },
): Promise<{ id: string }> {
  return db.planInduccion.create({
    data: {
      planId: data.planId,
      induccionId: data.induccionId,
      code: data.code,
      nombre: data.nombre,
      descripcion: data.descripcion ?? null,
      orden: data.orden,
      peso: data.peso,
      tareas: { create: data.tareas.map((t) => ({ titulo: t.titulo, descripcion: t.descripcion, orden: t.orden, peso: t.peso })) },
    },
    select: { id: true },
  });
}

/** Plan ACTIVO (vigente, no eliminado) de un colegio, si existe. */
export async function findActivePlanByColegio(colegioId: string, db: DbClient = prisma): Promise<{ id: string } | null> {
  return db.planRecuperacion.findFirst({ where: { colegioId, vigente: true, deletedAt: null }, select: { id: true } });
}

/** Inducciones vigentes de un plan con su id y progreso (para validar el cierre). */
export async function listInduccionesIdProgreso(planId: string, db: DbClient = prisma): Promise<{ id: string; progreso: number }[]> {
  const rows = await db.planInduccion.findMany({ where: { planId, deletedAt: null }, select: { id: true, progreso: true } });
  return rows.map((r) => ({ id: r.id, progreso: Number(r.progreso) }));
}

/** Enlaza al plan el último diagnóstico finalizado (no toca progreso ni historial). */
export async function linkDiagnostico(db: DbClient, planId: string, diagnosticoId: string): Promise<void> {
  await db.planRecuperacion.update({ where: { id: planId }, data: { diagnosticoId } });
}

/** Colegios activos (no eliminados) que aún no tienen un plan vigente (para la reparación). */
export async function listColegiosSinPlanActivo(db: DbClient = prisma): Promise<string[]> {
  const colegios = await db.colegio.findMany({
    where: { deletedAt: null, planes: { none: { vigente: true, deletedAt: null } } },
    select: { id: true },
  });
  return colegios.map((c) => c.id);
}

/** UserId del asesor con asignación ACTIVA del colegio (activo y no eliminado), o null. */
export async function findResponsableAsesorDeColegio(colegioId: string, db: DbClient = prisma): Promise<string | null> {
  const a = await db.asignacionColegio.findFirst({
    where: { colegioId, activo: true, deletedAt: null },
    select: { asesorProfile: { select: { userId: true, deletedAt: true, user: { select: { isActive: true, deletedAt: true } } } } },
  });
  if (!a) return null;
  const p = a.asesorProfile;
  if (p.deletedAt !== null || !p.user.isActive || p.user.deletedAt !== null) return null;
  return p.userId;
}

/** Responsable actual de un plan (para auditar la reasignación). */
export async function getPlanResponsable(id: string, db: DbClient = prisma): Promise<{ responsableUserId: string | null } | null> {
  return db.planRecuperacion.findFirst({ where: { id, deletedAt: null }, select: { responsableUserId: true } });
}

export async function setResponsable(db: DbClient, id: string, responsableUserId: string | null): Promise<void> {
  await db.planRecuperacion.update({ where: { id }, data: { responsableUserId } });
}

/** Usuario activo y no eliminado (validación de responsable destino). */
export async function findUsuarioActivoById(id: string, db: DbClient = prisma): Promise<{ id: string } | null> {
  return db.user.findFirst({ where: { id, isActive: true, deletedAt: null }, select: { id: true } });
}

/** Planes vigentes con los códigos de inducción presentes (para reparación idempotente). */
export async function listPlanesVigentesConCodigos(db: DbClient = prisma): Promise<{ id: string; inducciones: { code: string }[] }[]> {
  return db.planRecuperacion.findMany({
    where: { deletedAt: null, vigente: true },
    select: { id: true, inducciones: { where: { deletedAt: null }, select: { code: true } } },
  });
}

export async function getPlanInduccion(id: string, db: DbClient = prisma): Promise<{ id: string; planId: string } | null> {
  return db.planInduccion.findFirst({ where: { id, deletedAt: null }, select: { id: true, planId: true } });
}

export async function softDeletePlanInduccion(db: DbClient, id: string): Promise<void> {
  await db.planInduccion.update({ where: { id }, data: { deletedAt: new Date() } });
}

export async function listInduccionesForProgreso(planId: string, db: DbClient): Promise<{ peso: number; progreso: number }[]> {
  const rows = await db.planInduccion.findMany({ where: { planId, deletedAt: null }, select: { peso: true, progreso: true } });
  return rows.map((r) => ({ peso: r.peso, progreso: Number(r.progreso) }));
}

export async function updateProgresoInduccion(db: DbClient, id: string, progreso: number): Promise<void> {
  await db.planInduccion.update({ where: { id }, data: { progreso } });
}

// --------- Tareas ---------

export type TareaWriteData = {
  titulo: string;
  descripcion: string | null;
  peso: number;
  estadoTareaId: string | null;
  responsableUserId: string | null;
  acuerdos: string | null;
  proximaAccion: string | null;
  proximaFecha: Date | null;
  observaciones: string | null;
};

export async function nextTareaOrden(planInduccionId: string, db: DbClient): Promise<number> {
  const max = await db.tareaPlan.aggregate({ where: { planInduccionId, deletedAt: null }, _max: { orden: true } });
  return (max._max.orden ?? -1) + 1;
}

export async function createTarea(
  db: DbClient,
  data: TareaWriteData & { planInduccionId: string; orden: number },
): Promise<{ id: string }> {
  return db.tareaPlan.create({ data: { ...data, avance: 0 }, select: { id: true } });
}

export async function getTareaConPlan(
  id: string,
  db: DbClient = prisma,
  opts?: Restrict,
): Promise<{ id: string; planInduccionId: string; planId: string } | null> {
  const t = await db.tareaPlan.findFirst({
    where: {
      id,
      deletedAt: null,
      planInduccion: {
        deletedAt: null,
        plan: { deletedAt: null, ...(opts?.restrictToAsesorProfileId ? { colegio: colegioAssignedWhere(opts) } : {}) },
      },
    },
    select: { id: true, planInduccionId: true, planInduccion: { select: { planId: true } } },
  });
  if (!t) return null;
  return { id: t.id, planInduccionId: t.planInduccionId, planId: t.planInduccion.planId };
}

export async function updateTarea(db: DbClient, id: string, data: TareaWriteData): Promise<void> {
  await db.tareaPlan.update({ where: { id }, data });
}

/** Campos OPERATIVOS de una tarea (sin tocar título/descripción/peso/orden — estructura). */
export type TareaOperativaData = {
  estadoTareaId: string | null;
  responsableUserId: string | null;
  acuerdos: string | null;
  proximaAccion: string | null;
  proximaFecha: Date | null;
  observaciones: string | null;
};
export async function updateTareaOperativa(db: DbClient, id: string, data: TareaOperativaData): Promise<void> {
  await db.tareaPlan.update({ where: { id }, data });
}

export async function setAvance(db: DbClient, id: string, avance: number): Promise<void> {
  await db.tareaPlan.update({ where: { id }, data: { avance } });
}

export async function softDeleteTarea(db: DbClient, id: string): Promise<void> {
  await db.tareaPlan.update({ where: { id }, data: { deletedAt: new Date() } });
}

export async function listTareasForProgreso(planInduccionId: string, db: DbClient): Promise<{ avance: number; peso: number }[]> {
  return db.tareaPlan.findMany({ where: { planInduccionId, deletedAt: null }, select: { avance: true, peso: true } });
}

// --------- Lecturas para UI ---------

export async function listByColegio(colegioId: string, db: DbClient = prisma): Promise<PlanListItem[]> {
  const rows = await db.planRecuperacion.findMany({
    where: { colegioId, deletedAt: null },
    select: {
      id: true,
      estado: true,
      progreso: true,
      fechaInicio: true,
      diagnostico: { select: { nivelCode: true, nivelNombre: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((r) => ({
    id: r.id,
    estado: r.estado,
    progreso: Number(r.progreso),
    fechaInicio: r.fechaInicio,
    diagnosticoNivelCode: r.diagnostico?.nivelCode ?? null,
    diagnosticoNivelNombre: r.diagnostico?.nivelNombre ?? null,
  }));
}

// --------- Matriz de seguimiento (vista consolidada) ---------

function matrizWhere(filtros: MatrizFiltros, restrict: Restrict | undefined, ahora: Date): Prisma.PlanRecuperacionWhereInput {
  const colegioAnd: Prisma.ColegioWhereInput[] = [];
  if (restrict?.restrictToAsesorProfileId) {
    colegioAnd.push({ asignaciones: { some: { asesorProfileId: restrict.restrictToAsesorProfileId, activo: true, deletedAt: null } } });
  }
  if (filtros.asesorProfileId) {
    colegioAnd.push({ asignaciones: { some: { asesorProfileId: filtros.asesorProfileId, activo: true, deletedAt: null } } });
  }
  const colegio: Prisma.ColegioWhereInput = {
    deletedAt: null,
    ...(filtros.q ? { nombre: { contains: filtros.q, mode: "insensitive" } } : {}),
    ...(filtros.colegioId ? { id: filtros.colegioId } : {}),
    ...(colegioAnd.length ? { AND: colegioAnd } : {}),
  };

  const where: Prisma.PlanRecuperacionWhereInput = { deletedAt: null, colegio };
  if (filtros.estadoPlan) where.estado = filtros.estadoPlan;

  // Filtro por avance (a nivel de plan, sobre el progreso PERSISTIDO).
  const esVencida = filtros.avance === "vencida" || filtros.atrasados === true;
  if (esVencida) {
    if (!filtros.estadoPlan) where.estado = { in: ["ABIERTO", "EN_PROGRESO"] };
    where.fechaObjetivo = { lt: ahora };
    where.progreso = { lt: 100 };
  } else if (filtros.avance === "sin_iniciar") {
    where.progreso = { lte: 0 };
  } else if (filtros.avance === "en_progreso") {
    where.progreso = { gt: 0, lt: 100 };
  } else if (filtros.avance === "completada") {
    where.progreso = { gte: 100 };
  }

  // Filtros sobre relaciones (vía AND para no colisionar la clave `inducciones`).
  const and: Prisma.PlanRecuperacionWhereInput[] = [];
  if (filtros.induccionId) and.push({ inducciones: { some: { deletedAt: null, induccionId: filtros.induccionId } } });
  if (filtros.hastaProxima) {
    and.push({ inducciones: { some: { deletedAt: null, tareas: { some: { deletedAt: null, avance: { lt: 100 }, proximaFecha: { lte: filtros.hastaProxima } } } } } });
  }
  if (and.length) where.AND = and;
  return where;
}

export async function listMatrizSeguimiento(
  db: DbClient,
  input: { filtros: MatrizFiltros; sort: { field: MatrizSortField; dir: "asc" | "desc" }; skip: number; take: number; ahora: Date },
  restrict?: Restrict,
): Promise<{ items: MatrizFila[]; total: number }> {
  const where = matrizWhere(input.filtros, restrict, input.ahora);
  const orderBy: Prisma.PlanRecuperacionOrderByWithRelationInput =
    input.sort.field === "progreso" ? { progreso: input.sort.dir } : { colegio: { nombre: input.sort.dir } };

  const [rows, total] = await Promise.all([
    db.planRecuperacion.findMany({
      where,
      orderBy,
      skip: input.skip,
      take: input.take,
      select: {
        id: true,
        colegioId: true,
        estado: true,
        progreso: true,
        fechaObjetivo: true,
        colegio: {
          select: {
            nombre: true,
            // Responsable VIVO = asesor con asignación activa del colegio.
            asignaciones: {
              where: { activo: true, deletedAt: null, asesorProfile: { deletedAt: null, user: { isActive: true, deletedAt: null } } },
              take: 1,
              select: { asesorProfile: { select: { userId: true } } },
            },
          },
        },
        diagnostico: { select: { nivelNombre: true } },
        inducciones: {
          where: { deletedAt: null },
          orderBy: { orden: "asc" },
          select: {
            id: true,
            code: true,
            progreso: true,
            tareas: {
              where: { deletedAt: null, avance: { lt: 100 }, proximaFecha: { not: null } },
              select: { proximaFecha: true, proximaAccion: true },
              orderBy: { proximaFecha: "asc" },
            },
          },
        },
      },
    }),
    db.planRecuperacion.count({ where }),
  ]);

  // Último reporte por inducción (en lote) para derivar el estado consciente del reporte.
  const reportes = await latestReportesPorInducciones(rows.flatMap((p) => p.inducciones.map((i) => i.id)), db);

  const items: MatrizFila[] = rows.map((p) => {
    const celdas: Record<string, MatrizCeldaInduccion> = {};
    let proximaFecha: Date | null = null;
    let proximaAccion: string | null = null;
    for (const ind of p.inducciones) {
      const progresoInd = Number(ind.progreso);
      const rep = reportes.get(ind.id) ?? null;
      const proximaTarea = ind.tareas[0]?.proximaFecha ?? null;
      const proximaInd = rep?.proximaFecha ?? proximaTarea;
      const estado = estadoInduccion({ progreso: progresoInd, reporte: rep?.min ?? null, proximaFecha: proximaInd, ahora: input.ahora });
      celdas[ind.code] = { code: ind.code, planInduccionId: ind.id, progreso: progresoInd, estado };
      for (const t of ind.tareas) {
        if (t.proximaFecha && (proximaFecha === null || t.proximaFecha < proximaFecha)) {
          proximaFecha = t.proximaFecha;
          proximaAccion = t.proximaAccion;
        }
      }
    }
    const progreso = Number(p.progreso);
    const atrasado = (p.estado === "ABIERTO" || p.estado === "EN_PROGRESO") && p.fechaObjetivo !== null && p.fechaObjetivo < input.ahora && progreso < 100;
    return {
      planId: p.id,
      colegioId: p.colegioId,
      colegioNombre: p.colegio.nombre,
      estado: p.estado,
      progreso,
      responsableUserId: p.colegio.asignaciones[0]?.asesorProfile.userId ?? null,
      responsableNombre: null,
      fechaObjetivo: p.fechaObjetivo,
      diagnosticoNivelNombre: p.diagnostico?.nivelNombre ?? null,
      proximaFecha,
      proximaAccion,
      atrasado,
      celdas,
    };
  });
  return { items, total };
}

export type MatrizResumen = {
  planesActivos: number;
  planesAtrasados: number;
  induccionesCompletadas: number;
  tareasVencidas: number;
  progresoPromedio: number;
};

/** Indicadores de la matriz (acotados por alcance del asesor). */
export async function matrizResumen(db: DbClient, ahora: Date, restrict?: Restrict): Promise<MatrizResumen> {
  const colegioWhere = { deletedAt: null, ...colegioAssignedWhere(restrict) };
  const activos = { in: ["ABIERTO", "EN_PROGRESO"] as EstadoPlan[] };
  const [planesActivos, planesAtrasados, induccionesCompletadas, tareasVencidas, agg] = await Promise.all([
    db.planRecuperacion.count({ where: { deletedAt: null, estado: activos, colegio: colegioWhere } }),
    db.planRecuperacion.count({ where: { deletedAt: null, estado: activos, fechaObjetivo: { lt: ahora }, progreso: { lt: 100 }, colegio: colegioWhere } }),
    db.planInduccion.count({ where: { deletedAt: null, progreso: { gte: 100 }, plan: { deletedAt: null, colegio: colegioWhere } } }),
    db.tareaPlan.count({ where: { deletedAt: null, avance: { lt: 100 }, proximaFecha: { lt: ahora }, planInduccion: { deletedAt: null, plan: { deletedAt: null, colegio: colegioWhere } } } }),
    db.planRecuperacion.aggregate({ _avg: { progreso: true }, where: { deletedAt: null, estado: activos, colegio: colegioWhere } }),
  ]);
  return { planesActivos, planesAtrasados, induccionesCompletadas, tareasVencidas, progresoPromedio: agg._avg.progreso ? Number(agg._avg.progreso) : 0 };
}

/** Usuarios activos para los selectores de responsable. */
export async function listUsuariosActivos(db: DbClient = prisma): Promise<{ id: string; name: string }[]> {
  return db.user.findMany({ where: { isActive: true, deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } });
}

/** Nombres de usuario por id (para mostrar responsables; los ids no son FK). */
export async function getUserNames(ids: string[], db: DbClient = prisma): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return new Map();
  const users = await db.user.findMany({ where: { id: { in: unique } }, select: { id: true, name: true } });
  return new Map(users.map((u) => [u.id, u.name]));
}

export async function getPlanById(id: string, db: DbClient = prisma, opts?: Restrict): Promise<PlanDetail | null> {
  const p = await db.planRecuperacion.findFirst({
    where: { id, deletedAt: null, ...(opts?.restrictToAsesorProfileId ? { colegio: colegioAssignedWhere(opts) } : {}) },
    select: {
      id: true,
      colegioId: true,
      diagnosticoId: true,
      estado: true,
      responsableUserId: true,
      objetivo: true,
      fechaInicio: true,
      fechaObjetivo: true,
      observaciones: true,
      progreso: true,
      cerradoAt: true,
      canceladoAt: true,
      colegio: { select: { nombre: true } },
      diagnostico: { select: { nivelCode: true, nivelNombre: true } },
      inducciones: {
        where: { deletedAt: null },
        orderBy: { orden: "asc" },
        select: {
          id: true,
          code: true,
          nombre: true,
          orden: true,
          peso: true,
          progreso: true,
          tareas: {
            where: { deletedAt: null },
            orderBy: { orden: "asc" },
            select: {
              id: true,
              titulo: true,
              descripcion: true,
              orden: true,
              peso: true,
              estadoTareaId: true,
              responsableUserId: true,
              acuerdos: true,
              proximaAccion: true,
              proximaFecha: true,
              avance: true,
              observaciones: true,
              estadoTarea: { select: { nombre: true } },
              evidencias: {
                where: { deletedAt: null },
                orderBy: { createdAt: "desc" },
                select: { id: true, nombre: true, tipoMime: true, tamanoBytes: true, tareaId: true, createdAt: true },
              },
            },
          },
        },
      },
      evidencias: {
        where: { deletedAt: null, tareaId: null },
        orderBy: { createdAt: "desc" },
        select: { id: true, nombre: true, tipoMime: true, tamanoBytes: true, tareaId: true, createdAt: true },
      },
    },
  });
  if (!p) return null;

  const inducciones: InduccionInstanciaItem[] = p.inducciones.map((ind) => ({
    id: ind.id,
    code: ind.code,
    nombre: ind.nombre,
    orden: ind.orden,
    peso: ind.peso,
    progreso: Number(ind.progreso),
    tareas: ind.tareas.map(
      (t): TareaItem => ({
        id: t.id,
        titulo: t.titulo,
        descripcion: t.descripcion,
        orden: t.orden,
        peso: t.peso,
        estadoTareaId: t.estadoTareaId,
        estadoTareaNombre: t.estadoTarea?.nombre ?? null,
        responsableUserId: t.responsableUserId,
        responsableNombre: null,
        acuerdos: t.acuerdos,
        proximaAccion: t.proximaAccion,
        proximaFecha: t.proximaFecha,
        avance: t.avance,
        observaciones: t.observaciones,
        evidencias: t.evidencias as EvidenciaItem[],
      }),
    ),
  }));

  return {
    id: p.id,
    colegioId: p.colegioId,
    colegioNombre: p.colegio.nombre,
    diagnosticoId: p.diagnosticoId,
    diagnosticoNivelCode: p.diagnostico?.nivelCode ?? null,
    diagnosticoNivelNombre: p.diagnostico?.nivelNombre ?? null,
    estado: p.estado,
    responsableUserId: p.responsableUserId,
    responsableNombre: null,
    objetivo: p.objetivo,
    fechaInicio: p.fechaInicio,
    fechaObjetivo: p.fechaObjetivo,
    observaciones: p.observaciones,
    progreso: Number(p.progreso),
    cerradoAt: p.cerradoAt,
    canceladoAt: p.canceladoAt,
    inducciones,
    evidenciasPlan: p.evidencias as EvidenciaItem[],
  };
}
