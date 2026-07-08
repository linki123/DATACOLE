import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { hasPermission } from "@/lib/rbac";
import { resolverRestriccionAsesor } from "@/modules/asesores/isolation";
import { listAsesores } from "@/modules/asesores/repositories/asesor-repository";
import * as actividadRepo from "@/modules/actividades/repositories/actividad-repository";

export type CalendarKind = "reunion" | "pendiente";
export type CalendarEstado = "PENDIENTE" | "CONFIRMADA" | "REALIZADA" | "REPROGRAMADA" | "CANCELADA" | "VENCIDA";

export type CalendarEvent = {
  /** Id estable del evento en el calendario (reunión: reunionId; pendiente: asignacionId). */
  key: string;
  /** Id de la entidad subyacente (reunión o actividad) para acciones. */
  refId: string;
  kind: CalendarKind;
  titulo: string;
  colegioNombre: string | null;
  inicio: string; // ISO
  fin: string | null; // ISO
  estado: CalendarEstado;
  enlace: string | null;
  ownerUserId: string;
  ownerNombre: string;
  inducciones: number;
  /** Link de detalle (reuniones). Los pendientes se abren en el drawer. */
  href: string | null;
  /** Si el evento puede reprogramarse arrastrándolo (drag & drop seguro). */
  reprogramable: boolean;
};

export type CalendarioResultado = {
  eventos: CalendarEvent[];
  /** userId → color/índice para superponer varios asesores (jefatura). */
  owners: { userId: string; nombre: string }[];
  puedeVerEquipo: boolean;
  puedeGestionar: boolean;
};

type Rango = { inicio: Date; fin: Date };

function reunionEstado(estado: string, fecha: Date, ahora: Date): CalendarEstado {
  if ((estado === "PROGRAMADA" || estado === "CONFIRMADA" || estado === "REPROGRAMADA") && fecha.getTime() < ahora.getTime()) {
    return "VENCIDA";
  }
  return estado as CalendarEstado;
}
function pendienteEstado(estado: string, fecha: Date, ahora: Date): CalendarEstado {
  if (estado === "PENDIENTE" && fecha.getTime() < ahora.getTime()) return "VENCIDA";
  return estado as CalendarEstado;
}

/**
 * Calendario unificado (reuniones + pendientes) del rango indicado.
 * Aislamiento en servidor: un asesor solo ve su propio calendario; jefatura con
 * `agenda.ver_equipo` puede superponer los asesores seleccionados.
 */
export async function getCalendario(rango: Rango, opts: { asesorProfileIds?: string[] } = {}): Promise<CalendarioResultado> {
  const actor = await requirePermission("agenda.ver");
  const restrict = await resolverRestriccionAsesor(actor);
  if (restrict === "none") return { eventos: [], owners: [], puedeVerEquipo: false, puedeGestionar: false };

  const puedeVerEquipo = !restrict && hasPermission(actor, "agenda.ver_equipo");
  const puedeGestionar = hasPermission(actor, "actividades.gestionar") || hasPermission(actor, "reuniones.gestionar");

  // Resolver los usuarios objetivo.
  let targets: { userId: string; nombre: string }[];
  if (restrict) {
    targets = [{ userId: actor.id, nombre: actor.name }];
  } else if (puedeVerEquipo && opts.asesorProfileIds && opts.asesorProfileIds.length > 0) {
    const seleccion = new Set(opts.asesorProfileIds);
    targets = (await listAsesores())
      .filter((a) => seleccion.has(a.id) && a.isActive)
      .map((a) => ({ userId: a.userId, nombre: a.name }));
  } else {
    targets = [{ userId: actor.id, nombre: actor.name }];
  }
  const userIds = targets.map((t) => t.userId);
  const nombrePorUser = new Map(targets.map((t) => [t.userId, t.nombre]));
  if (userIds.length === 0) return { eventos: [], owners: [], puedeVerEquipo, puedeGestionar };

  const ahora = new Date();
  const [reuniones, actividades] = await Promise.all([
    prisma.reunion.findMany({
      where: { responsableUserId: { in: userIds }, deletedAt: null, fecha: { gte: rango.inicio, lt: rango.fin } },
      select: { id: true, asunto: true, estado: true, fecha: true, fin: true, ubicacionEnlace: true, responsableUserId: true, colegio: { select: { nombre: true } }, _count: { select: { inducciones: true } } },
      orderBy: { fecha: "asc" },
      take: 600,
    }),
    actividadRepo.listParaCalendario(userIds, rango.inicio, rango.fin, prisma),
  ]);

  const eventos: CalendarEvent[] = [];
  for (const r of reuniones) {
    const estado = reunionEstado(r.estado, r.fecha, ahora);
    eventos.push({
      key: `reunion:${r.id}`,
      refId: r.id,
      kind: "reunion",
      titulo: r.asunto,
      colegioNombre: r.colegio.nombre,
      inicio: r.fecha.toISOString(),
      fin: r.fin ? r.fin.toISOString() : null,
      estado,
      enlace: r.ubicacionEnlace,
      ownerUserId: r.responsableUserId ?? "",
      ownerNombre: r.responsableUserId ? nombrePorUser.get(r.responsableUserId) ?? "—" : "—",
      inducciones: r._count.inducciones,
      href: `/reuniones/${r.id}`,
      reprogramable: r.estado === "PROGRAMADA" || r.estado === "CONFIRMADA" || r.estado === "REPROGRAMADA",
    });
  }
  for (const a of actividades) {
    eventos.push({
      key: `pendiente:${a.asignacionId}`,
      refId: a.actividadId,
      kind: "pendiente",
      titulo: a.titulo,
      colegioNombre: a.colegioNombre,
      inicio: a.fechaProgramada.toISOString(),
      fin: a.fin ? a.fin.toISOString() : null,
      estado: pendienteEstado(a.estado, a.fechaProgramada, ahora),
      enlace: a.enlace,
      ownerUserId: a.userId,
      ownerNombre: nombrePorUser.get(a.userId) ?? "—",
      inducciones: a.inducciones,
      href: null,
      reprogramable: a.estado === "PENDIENTE" || a.estado === "REPROGRAMADA",
    });
  }
  eventos.sort((x, y) => x.inicio.localeCompare(y.inicio));

  return { eventos, owners: targets, puedeVerEquipo, puedeGestionar };
}

/** Asesores para la checklist de superposición (jefatura). */
export async function getAsesoresParaCalendario(): Promise<{ asesorProfileId: string; userId: string; nombre: string }[]> {
  await requirePermission("agenda.ver_equipo");
  return (await listAsesores())
    .filter((a) => a.isActive)
    .map((a) => ({ asesorProfileId: a.id, userId: a.userId, nombre: a.name }));
}

/** Modalidades activas (con `requiereUbicacion`) para crear reuniones desde el calendario. */
export async function getModalidadesCalendario(): Promise<{ id: string; nombre: string; requiereUbicacion: boolean }[]> {
  await requirePermission("agenda.ver");
  return prisma.modalidadReunion.findMany({
    where: { activo: true, deletedAt: null },
    select: { id: true, nombre: true, requiereUbicacion: true },
    orderBy: { orden: "asc" },
  });
}
