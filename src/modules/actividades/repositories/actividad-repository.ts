import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";
import type { EstadoActividad, PrioridadActividad } from "@/generated/prisma/client";
import type { ActividadDetalle } from "@/modules/actividades/types";

export type CreateActividadData = {
  titulo: string;
  descripcion: string | null;
  colegioId: string | null;
  prioridad: PrioridadActividad;
  ubicacionEnlace: string | null;
  recordatorioMinutos: number | null;
  fechaProgramada: Date;
  fin: Date | null;
  creadorUserId: string;
  asignadosUserIds: string[];
  planInduccionIds: string[];
};

export async function create(db: DbClient, data: CreateActividadData): Promise<{ id: string }> {
  return db.actividadPendiente.create({
    data: {
      titulo: data.titulo,
      descripcion: data.descripcion,
      colegioId: data.colegioId,
      prioridad: data.prioridad,
      ubicacionEnlace: data.ubicacionEnlace,
      recordatorioMinutos: data.recordatorioMinutos,
      fechaProgramada: data.fechaProgramada,
      fin: data.fin,
      creadorUserId: data.creadorUserId,
      asignaciones: { create: [...new Set(data.asignadosUserIds)].map((userId) => ({ userId })) },
      inducciones: { create: [...new Set(data.planInduccionIds)].map((planInduccionId) => ({ planInduccionId })) },
    },
    select: { id: true },
  });
}

/** Cabecera para control de acceso/edición (creador + asignados). */
export async function getForAccess(id: string, db: DbClient = prisma) {
  return db.actividadPendiente.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true, creadorUserId: true, colegioId: true, fechaProgramada: true,
      asignaciones: { select: { id: true, userId: true, estado: true } },
    },
  });
}

export async function update(db: DbClient, id: string, data: Omit<CreateActividadData, "creadorUserId" | "asignadosUserIds" | "planInduccionIds">): Promise<void> {
  await db.actividadPendiente.update({
    where: { id },
    data: {
      titulo: data.titulo, descripcion: data.descripcion, colegioId: data.colegioId, prioridad: data.prioridad,
      ubicacionEnlace: data.ubicacionEnlace, recordatorioMinutos: data.recordatorioMinutos, fechaProgramada: data.fechaProgramada, fin: data.fin,
    },
  });
}

/** Reprograma conservando la fecha anterior (no crea un evento adicional). */
export async function setFechaProgramada(db: DbClient, id: string, fechaAnterior: Date, fechaNueva: Date): Promise<void> {
  await db.actividadPendiente.update({
    where: { id },
    data: { fechaProgramada: fechaNueva, fechaProgramadaAnterior: fechaAnterior },
  });
}

/** Actualiza inicio + fin (mover/redimensionar). Si `fechaAnterior` se pasa, la conserva. */
export async function setHorario(db: DbClient, id: string, inicio: Date, fin: Date | null, fechaAnterior?: Date): Promise<void> {
  await db.actividadPendiente.update({
    where: { id },
    data: { fechaProgramada: inicio, fin, ...(fechaAnterior !== undefined ? { fechaProgramadaAnterior: fechaAnterior } : {}) },
  });
}

export async function softDelete(db: DbClient, id: string): Promise<void> {
  await db.actividadPendiente.update({ where: { id }, data: { deletedAt: new Date() } });
}

/**
 * Cambia el estado de la asignación de un usuario (idempotente: solo si difiere).
 * Devuelve el número de filas afectadas (0 = ya estaba en ese estado o no asignado).
 */
export async function setEstadoAsignacion(db: DbClient, actividadId: string, userId: string, estado: EstadoActividad): Promise<number> {
  const r = await db.actividadAsignacion.updateMany({
    where: { actividadId, userId, estado: { not: estado } },
    data: { estado, completadaAt: estado === "REALIZADA" ? new Date() : null },
  });
  return r.count;
}

export async function setReprogramadaParaAsignados(db: DbClient, actividadId: string): Promise<void> {
  // Las asignaciones aún pendientes pasan a REPROGRAMADA (las ya realizadas/canceladas no se tocan).
  await db.actividadAsignacion.updateMany({ where: { actividadId, estado: "PENDIENTE" }, data: { estado: "REPROGRAMADA" } });
}

export async function existeAsignacion(db: DbClient, actividadId: string, userId: string): Promise<boolean> {
  return (await db.actividadAsignacion.count({ where: { actividadId, userId } })) > 0;
}

/** Detalle completo (drawer). Resuelve nombres de asignados, colegio e inducciones (FKs scalar). */
export async function getDetalle(id: string, db: DbClient = prisma): Promise<ActividadDetalle | null> {
  const a = await db.actividadPendiente.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true, titulo: true, descripcion: true, colegioId: true, prioridad: true, ubicacionEnlace: true,
      recordatorioMinutos: true, fechaProgramada: true, fin: true, fechaProgramadaAnterior: true, creadorUserId: true,
      asignaciones: { select: { id: true, userId: true, estado: true, completadaAt: true } },
      inducciones: { select: { planInduccionId: true } },
    },
  });
  if (!a) return null;
  const userIds = a.asignaciones.map((x) => x.userId);
  const indIds = a.inducciones.map((x) => x.planInduccionId);
  const [usuarios, colegio, inducciones] = await Promise.all([
    userIds.length ? db.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } }) : Promise.resolve([]),
    a.colegioId ? db.colegio.findUnique({ where: { id: a.colegioId }, select: { nombre: true } }) : Promise.resolve(null),
    indIds.length ? db.planInduccion.findMany({ where: { id: { in: indIds } }, select: { id: true, nombre: true } }) : Promise.resolve([]),
  ]);
  const nombres = new Map(usuarios.map((u) => [u.id, u.name]));
  const indNombres = new Map(inducciones.map((i) => [i.id, i.nombre]));
  return {
    id: a.id, titulo: a.titulo, descripcion: a.descripcion, colegioId: a.colegioId, colegioNombre: colegio?.nombre ?? null,
    prioridad: a.prioridad, ubicacionEnlace: a.ubicacionEnlace, recordatorioMinutos: a.recordatorioMinutos,
    fechaProgramada: a.fechaProgramada, fin: a.fin, fechaProgramadaAnterior: a.fechaProgramadaAnterior, creadorUserId: a.creadorUserId,
    asignaciones: a.asignaciones.map((x) => ({ id: x.id, userId: x.userId, userNombre: nombres.get(x.userId) ?? "—", estado: x.estado, completadaAt: x.completadaAt })),
    inducciones: a.inducciones.map((x) => ({ planInduccionId: x.planInduccionId, nombre: indNombres.get(x.planInduccionId) ?? "Inducción" })),
  };
}

export type ActividadCalendarioRow = {
  asignacionId: string;
  actividadId: string;
  userId: string;
  estado: EstadoActividad;
  titulo: string;
  prioridad: PrioridadActividad;
  colegioId: string | null;
  colegioNombre: string | null;
  enlace: string | null;
  fechaProgramada: Date;
  fin: Date | null;
  inducciones: number;
};

/** Actividades asignadas a `userIds` cuyo `fechaProgramada` cae en [inicio, fin). */
export async function listParaCalendario(userIds: string[], inicio: Date, fin: Date, db: DbClient = prisma): Promise<ActividadCalendarioRow[]> {
  if (userIds.length === 0) return [];
  const rows = await db.actividadAsignacion.findMany({
    where: { userId: { in: userIds }, actividad: { deletedAt: null, fechaProgramada: { gte: inicio, lt: fin } } },
    select: {
      id: true, userId: true, estado: true,
      actividad: {
        select: {
          id: true, titulo: true, prioridad: true, colegioId: true, ubicacionEnlace: true, fechaProgramada: true, fin: true,
          _count: { select: { inducciones: true } },
        },
      },
    },
    orderBy: { actividad: { fechaProgramada: "asc" } },
    take: 500,
  });
  const colegioIds = [...new Set(rows.map((r) => r.actividad.colegioId).filter((x): x is string => Boolean(x)))];
  const colNombres = colegioIds.length
    ? new Map((await db.colegio.findMany({ where: { id: { in: colegioIds } }, select: { id: true, nombre: true } })).map((c) => [c.id, c.nombre]))
    : new Map<string, string>();
  return rows.map((r) => ({
    asignacionId: r.id, actividadId: r.actividad.id, userId: r.userId, estado: r.estado,
    titulo: r.actividad.titulo, prioridad: r.actividad.prioridad, colegioId: r.actividad.colegioId,
    colegioNombre: r.actividad.colegioId ? colNombres.get(r.actividad.colegioId) ?? null : null,
    enlace: r.actividad.ubicacionEnlace,
    fechaProgramada: r.actividad.fechaProgramada, fin: r.actividad.fin,
    inducciones: r.actividad._count.inducciones,
  }));
}

/** Próxima actividad pendiente del usuario (para "siguiente actividad"). */
export async function siguientePendiente(
  userId: string,
  desde: Date,
  db: DbClient = prisma,
): Promise<{ id: string; titulo: string; fechaProgramada: Date; colegioNombre: string | null } | null> {
  const row = await db.actividadAsignacion.findFirst({
    where: { userId, estado: "PENDIENTE", actividad: { deletedAt: null, fechaProgramada: { gte: desde } } },
    select: { actividad: { select: { id: true, titulo: true, fechaProgramada: true, colegioId: true } } },
    orderBy: { actividad: { fechaProgramada: "asc" } },
  });
  if (!row) return null;
  const colegioNombre = row.actividad.colegioId
    ? (await db.colegio.findUnique({ where: { id: row.actividad.colegioId }, select: { nombre: true } }))?.nombre ?? null
    : null;
  return { id: row.actividad.id, titulo: row.actividad.titulo, fechaProgramada: row.actividad.fechaProgramada, colegioNombre };
}

/** Filtra los ids que corresponden a usuarios activos (no eliminados). */
export async function filterActiveUserIds(ids: string[], db: DbClient = prisma): Promise<string[]> {
  if (ids.length === 0) return [];
  const rows = await db.user.findMany({ where: { id: { in: [...new Set(ids)] }, isActive: true, deletedAt: null }, select: { id: true } });
  return rows.map((r) => r.id);
}

/** Cuántas de las inducciones indicadas pertenecen a un plan vigente del colegio (sin mezclar colegios). */
export async function contarInduccionesColegio(db: DbClient, colegioId: string, ids: string[]): Promise<number> {
  if (ids.length === 0) return 0;
  return db.planInduccion.count({ where: { id: { in: [...new Set(ids)] }, deletedAt: null, plan: { colegioId, deletedAt: null } } });
}

/** Inducciones activas del plan vigente del colegio (para el selector del formulario). */
export async function listInduccionesColegio(colegioId: string, db: DbClient = prisma): Promise<{ id: string; nombre: string }[]> {
  const rows = await db.planInduccion.findMany({
    where: { deletedAt: null, plan: { colegioId, deletedAt: null, vigente: true } },
    select: { id: true, nombre: true },
    orderBy: { orden: "asc" },
  });
  return rows.map((r) => ({ id: r.id, nombre: r.nombre }));
}
