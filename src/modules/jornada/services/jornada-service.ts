import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import { requireUser } from "@/lib/permissions";
import { rangoDia } from "@/modules/metas/periodo";
import { computeFilasCore, resumirFilas } from "@/modules/metas/services/meta-report-service";
import type { EstadoMeta, MetaFilaReporte, MetaResumen } from "@/modules/metas/types";
import * as actividadRepo from "@/modules/actividades/repositories/actividad-repository";
import { computeCumplimientoCore, type CumplimientoDiario } from "@/modules/cumplimiento/services/cumplimiento-service";

/** Códigos de las metas diarias OFICIALES (las únicas mostradas en "Mis metas de hoy"). */
const METAS_OFICIALES_DIARIAS = ["REUNIONES_AGENDADAS", "REVISIONES_COLEGIOS_DIARIO"] as const;

export type ActividadItem = {
  id: string;
  colegioNombre: string;
  fecha: Date;
  asunto: string;
  estado: string;
  inducciones: number;
};

export type ProximaActividad = { tipo: "reunion" | "pendiente"; titulo: string; colegioNombre: string | null; fecha: Date; href: string };
export type PendienteItem = { id: string; titulo: string; colegioNombre: string | null; fecha: Date };

/** Una meta diaria oficial con su avance (X / objetivo). */
export type MetaOficial = { code: string; nombre: string; resultado: number | null; objetivo: number | null; estado: EstadoMeta; unidad: string | null };

/** Revisiones de colegio de HOY (fuente: RevisionColegio, NUNCA reuniones). */
export type RevisionesJornada = { colegiosRevisadosHoy: number; sinCambiosHoy: number; conCambiosHoy: number; colegiosPendientes: number };

export type MiJornada = {
  siguiente: ProximaActividad | null;
  hoy: ActividadItem[];
  pendientesHoy: PendienteItem[];
  porConfirmar: ActividadItem[];
  vencidas: ActividadItem[];
  realizadasSinReporte: ActividadItem[];
  cumplimiento: CumplimientoDiario;
  metasHoy: MetaResumen;
  metasSemana: MetaResumen;
  /** Las dos metas diarias oficiales con su avance (Reuniones agendadas / Colegios revisados). */
  metasOficiales: MetaOficial[];
  /** Revisiones de hoy (sin/con cambios) y colegios pendientes de revisar. */
  revisiones: RevisionesJornada;
};

function mapItem(r: { id: string; fecha: Date; asunto: string; estado: string; colegio: { nombre: string }; _count: { inducciones: number } }): ActividadItem {
  return { id: r.id, colegioNombre: r.colegio.nombre, fecha: r.fecha, asunto: r.asunto, estado: r.estado, inducciones: r._count.inducciones };
}

const SELECT = {
  id: true,
  fecha: true,
  asunto: true,
  estado: true,
  colegio: { select: { nombre: true } },
  _count: { select: { inducciones: true } },
} as const;

/**
 * Jornada operativa del asesor autenticado. SOLO su alcance (atribución por
 * `responsableUserId`). No expone datos globales ni de otros asesores.
 */
export async function getMiJornada(db: PrismaClient = prisma): Promise<{ nombre: string; data: MiJornada }> {
  const actor = await requireUser();
  const ahora = new Date();
  const hoyRango = rangoDia(ahora);
  const mias = { responsableUserId: actor.id, deletedAt: null } as const;

  const [hoy, porConfirmar, vencidas, realizadas] = await Promise.all([
    db.reunion.findMany({ where: { ...mias, fecha: { gte: hoyRango.inicio, lt: hoyRango.fin }, estado: { in: ["PROGRAMADA", "CONFIRMADA"] } }, select: SELECT, orderBy: { fecha: "asc" } }),
    db.reunion.findMany({ where: { ...mias, estado: "PROGRAMADA", fecha: { gte: ahora } }, select: SELECT, orderBy: { fecha: "asc" }, take: 50 }),
    db.reunion.findMany({ where: { ...mias, estado: { in: ["PROGRAMADA", "CONFIRMADA"] }, fecha: { lt: ahora } }, select: SELECT, orderBy: { fecha: "asc" }, take: 50 }),
    db.reunion.findMany({ where: { ...mias, estado: "REALIZADA" }, select: { ...SELECT, id: true }, orderBy: { fecha: "desc" }, take: 100 }),
  ]);

  // Realizadas SIN reporte vinculado (trazabilidad por reunionId, no por fechas).
  const realizadasIds = realizadas.map((r) => r.id);
  const conReporte = new Set(
    realizadasIds.length
      ? (await db.reporteInduccion.findMany({ where: { reunionId: { in: realizadasIds }, deletedAt: null }, select: { reunionId: true } })).map((x) => x.reunionId as string)
      : [],
  );
  const realizadasSinReporte = realizadas.filter((r) => !conReporte.has(r.id));

  // Resumen de metas personales (en vivo): hoy (diario) y semana.
  const [filasHoy, filasSemana] = await Promise.all([
    computeFilasCore({ db, periodicidad: "DIARIA", fecha: ahora, userId: actor.id, ahora }),
    computeFilasCore({ db, periodicidad: "SEMANAL", fecha: ahora, userId: actor.id, ahora }),
  ]);
  // Metas diarias OFICIALES (en el orden definido) extraídas de las filas calculadas.
  const filaPorCode = new Map(filasHoy.map((f) => [f.code, f]));
  const metasOficiales: MetaOficial[] = METAS_OFICIALES_DIARIAS
    .map((code) => filaPorCode.get(code))
    .filter((f): f is MetaFilaReporte => Boolean(f))
    .map((f) => ({ code: f.code, nombre: f.nombre, resultado: f.resultado, objetivo: f.valorObjetivo, estado: f.estado, unidad: f.unidad }));

  // Revisiones de colegio de HOY (fuente EXCLUSIVA de la meta de revisiones: RevisionColegio).
  const revisionesHoy = await db.revisionColegio.findMany({
    where: { asesorUserId: actor.id, revisadaAt: { gte: hoyRango.inicio, lt: hoyRango.fin } },
    select: { colegioId: true, resultado: true },
  });
  const colegiosRevisadosHoySet = new Set(revisionesHoy.map((r) => r.colegioId));
  const perfil = await db.asesorProfile.findUnique({ where: { userId: actor.id }, select: { id: true } });
  let colegiosPendientes = 0;
  if (perfil) {
    const asignados = await db.asignacionColegio.findMany({
      where: { asesorProfileId: perfil.id, activo: true, deletedAt: null, colegio: { deletedAt: null } },
      select: { colegioId: true },
    });
    colegiosPendientes = asignados.filter((a) => !colegiosRevisadosHoySet.has(a.colegioId)).length;
  }
  const revisiones: RevisionesJornada = {
    colegiosRevisadosHoy: colegiosRevisadosHoySet.size,
    sinCambiosHoy: revisionesHoy.filter((r) => r.resultado === "SIN_CAMBIOS").length,
    conCambiosHoy: revisionesHoy.filter((r) => r.resultado === "CON_CAMBIOS").length,
    colegiosPendientes,
  };

  // Calendario: siguiente actividad, pendientes de hoy y cumplimiento diario.
  const [proxReunion, proxPendiente, pendientesHoyRows, cumplimiento] = await Promise.all([
    db.reunion.findFirst({ where: { ...mias, estado: { in: ["PROGRAMADA", "CONFIRMADA"] }, fecha: { gte: ahora } }, select: { id: true, asunto: true, fecha: true, colegio: { select: { nombre: true } } }, orderBy: { fecha: "asc" } }),
    actividadRepo.siguientePendiente(actor.id, ahora, db),
    actividadRepo.listParaCalendario([actor.id], hoyRango.inicio, hoyRango.fin, db),
    computeCumplimientoCore(db, actor.id, ahora),
  ]);
  const candidatos: ProximaActividad[] = [];
  if (proxReunion) candidatos.push({ tipo: "reunion", titulo: proxReunion.asunto, colegioNombre: proxReunion.colegio.nombre, fecha: proxReunion.fecha, href: `/reuniones/${proxReunion.id}` });
  if (proxPendiente) candidatos.push({ tipo: "pendiente", titulo: proxPendiente.titulo, colegioNombre: proxPendiente.colegioNombre, fecha: proxPendiente.fechaProgramada, href: "/agenda?vista=dia" });
  candidatos.sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
  const siguiente = candidatos[0] ?? null;
  const pendientesHoy: PendienteItem[] = pendientesHoyRows
    .filter((r) => r.estado === "PENDIENTE")
    .map((r) => ({ id: r.actividadId, titulo: r.titulo, colegioNombre: r.colegioNombre, fecha: r.fechaProgramada }));

  return {
    nombre: actor.name,
    data: {
      siguiente,
      hoy: hoy.map(mapItem),
      pendientesHoy,
      porConfirmar: porConfirmar.map(mapItem),
      vencidas: vencidas.map(mapItem),
      realizadasSinReporte: realizadasSinReporte.map(mapItem),
      cumplimiento,
      metasHoy: resumirFilas(filasHoy),
      metasSemana: resumirFilas(filasSemana),
      metasOficiales,
      revisiones,
    },
  };
}
