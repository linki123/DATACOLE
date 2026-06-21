import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";
import type { EstadoPlan } from "@/modules/recuperacion/estados";
import type {
  EvidenciaItem,
  InduccionInstanciaItem,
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
  data: { colegioId: string; diagnosticoId: string; responsableUserId: string | null; objetivo: string | null; fechaObjetivo: Date | null },
): Promise<{ id: string }> {
  return db.planRecuperacion.create({
    data: {
      colegioId: data.colegioId,
      diagnosticoId: data.diagnosticoId,
      responsableUserId: data.responsableUserId,
      objetivo: data.objetivo,
      fechaObjetivo: data.fechaObjetivo,
      estado: "ABIERTO",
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
  data: { responsableUserId: string | null; objetivo: string | null; fechaObjetivo: Date | null; observaciones: string | null },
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
      orden: data.orden,
      peso: data.peso,
      tareas: { create: data.tareas.map((t) => ({ titulo: t.titulo, descripcion: t.descripcion, orden: t.orden, peso: t.peso })) },
    },
    select: { id: true },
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
    diagnosticoNivelCode: r.diagnostico.nivelCode,
    diagnosticoNivelNombre: r.diagnostico.nivelNombre,
  }));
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
    diagnosticoNivelCode: p.diagnostico.nivelCode,
    diagnosticoNivelNombre: p.diagnostico.nivelNombre,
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
