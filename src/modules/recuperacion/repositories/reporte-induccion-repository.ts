import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";
import type { EstadoReporteInduccion } from "@/generated/prisma/client";
import { estadoReporteCard, type ReporteCardEstado } from "@/modules/recuperacion/reporte-estado";

type Restrict = { restrictToAsesorProfileId?: string };

export type ReporteInduccionItem = {
  id: string;
  responsableUserId: string | null;
  responsableNombre: string | null;
  registroHelpdesk: string | null;
  capturaUrl: string | null;
  grabacionUrl: string | null;
  acuerdosCierre: string | null;
  proximaAccion: string | null;
  proximaFecha: Date | null;
  observaciones: string | null;
  estado: EstadoReporteInduccion;
  creadoPorUserId: string | null;
  creadoPorNombre: string | null;
  createdAt: Date;
};

export type ReporteWriteData = {
  planInduccionId: string;
  responsableUserId: string | null;
  registroHelpdesk: string | null;
  capturaUrl: string | null;
  grabacionUrl: string | null;
  acuerdosCierre: string | null;
  proximaAccion: string | null;
  proximaFecha: Date | null;
  observaciones: string | null;
  estado: EstadoReporteInduccion;
  creadoPorUserId: string | null;
  reunionId: string | null;
};

/** Verifica que la inducción exista y pertenezca a un plan ACCESIBLE (aislamiento del asesor). */
export async function getPlanInduccionAccesible(
  planInduccionId: string,
  db: DbClient = prisma,
  opts?: Restrict,
): Promise<{ id: string; planId: string; colegioId: string; nombre: string; progreso: number } | null> {
  const pi = await db.planInduccion.findFirst({
    where: {
      id: planInduccionId,
      deletedAt: null,
      plan: {
        deletedAt: null,
        ...(opts?.restrictToAsesorProfileId
          ? { colegio: { asignaciones: { some: { asesorProfileId: opts.restrictToAsesorProfileId, activo: true, deletedAt: null } } } }
          : {}),
      },
    },
    select: { id: true, planId: true, nombre: true, progreso: true, plan: { select: { colegioId: true } } },
  });
  if (!pi) return null;
  return { id: pi.id, planId: pi.planId, colegioId: pi.plan.colegioId, nombre: pi.nombre, progreso: Number(pi.progreso) };
}

export async function createReporte(db: DbClient, data: ReporteWriteData): Promise<{ id: string }> {
  return db.reporteInduccion.create({ data, select: { id: true } });
}

export type TarjetaReporte = {
  reunionId: string;
  fecha: Date;
  resultado: string | null;
  estado: ReporteCardEstado;
  faltantes: string[];
  reporteId: string | null;
};

/** Una tarjeta por reunión REALIZADA vinculada a la inducción, con el estado de su reporte. */
export async function getTarjetasReporte(planInduccionId: string, db: DbClient = prisma): Promise<TarjetaReporte[]> {
  const realizadas = await db.reunionInduccion.findMany({
    where: { planInduccionId, reunion: { estado: "REALIZADA", deletedAt: null } },
    select: { reunion: { select: { id: true, fecha: true, resultado: true } } },
    orderBy: { reunion: { fecha: "desc" } },
  });
  const ids = realizadas.map((r) => r.reunion.id);
  const reportes = ids.length
    ? await db.reporteInduccion.findMany({
        where: { planInduccionId, reunionId: { in: ids }, deletedAt: null },
        orderBy: { createdAt: "desc" },
        select: { id: true, reunionId: true, responsableUserId: true, registroHelpdesk: true, capturaUrl: true, grabacionUrl: true, acuerdosCierre: true, proximaAccion: true, proximaFecha: true },
      })
    : [];
  const porReunion = new Map<string, (typeof reportes)[number]>();
  for (const r of reportes) if (r.reunionId && !porReunion.has(r.reunionId)) porReunion.set(r.reunionId, r);

  return realizadas.map((rr) => {
    const rep = porReunion.get(rr.reunion.id) ?? null;
    const { estado, faltantes } = estadoReporteCard(rep);
    return { reunionId: rr.reunion.id, fecha: rr.reunion.fecha, resultado: rr.reunion.resultado, estado, faltantes, reporteId: rep?.id ?? null };
  });
}


/** Campos del último reporte (para validar evidencia mínima / estado). */
export async function latestReporteCampos(
  planInduccionId: string,
  db: DbClient = prisma,
): Promise<{
  responsableUserId: string | null;
  registroHelpdesk: string | null;
  capturaUrl: string | null;
  grabacionUrl: string | null;
  acuerdosCierre: string | null;
  proximaAccion: string | null;
  proximaFecha: Date | null;
} | null> {
  return db.reporteInduccion.findFirst({
    where: { planInduccionId, deletedAt: null },
    orderBy: { createdAt: "desc" },
    select: { responsableUserId: true, registroHelpdesk: true, capturaUrl: true, grabacionUrl: true, acuerdosCierre: true, proximaAccion: true, proximaFecha: true },
  });
}

/** Historial completo de reportes de una inducción (más reciente primero), con nombres resueltos. */
export async function listReportes(planInduccionId: string, db: DbClient = prisma): Promise<ReporteInduccionItem[]> {
  const rows = await db.reporteInduccion.findMany({
    where: { planInduccionId, deletedAt: null },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      responsableUserId: true,
      registroHelpdesk: true,
      capturaUrl: true,
      grabacionUrl: true,
      acuerdosCierre: true,
      proximaAccion: true,
      proximaFecha: true,
      observaciones: true,
      estado: true,
      creadoPorUserId: true,
      createdAt: true,
    },
  });
  const ids = [...new Set(rows.flatMap((r) => [r.responsableUserId, r.creadoPorUserId]).filter((x): x is string => Boolean(x)))];
  const nombres = ids.length ? new Map((await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })).map((u) => [u.id, u.name])) : new Map<string, string>();
  return rows.map((r) => ({
    ...r,
    responsableNombre: r.responsableUserId ? (nombres.get(r.responsableUserId) ?? null) : null,
    creadoPorNombre: r.creadoPorUserId ? (nombres.get(r.creadoPorUserId) ?? null) : null,
  }));
}

/** Últimos reportes (campos para estado) de un conjunto de inducciones, en lote (sin N+1). */
export async function latestReportesPorInducciones(
  planInduccionIds: string[],
  db: DbClient = prisma,
): Promise<Map<string, { proximaFecha: Date | null; min: { responsableUserId: string | null; registroHelpdesk: string | null; capturaUrl: string | null; grabacionUrl: string | null; acuerdosCierre: string | null; proximaAccion: string | null; proximaFecha: Date | null } }>> {
  if (planInduccionIds.length === 0) return new Map();
  const rows = await db.reporteInduccion.findMany({
    where: { planInduccionId: { in: planInduccionIds }, deletedAt: null },
    orderBy: { createdAt: "desc" },
    select: { planInduccionId: true, responsableUserId: true, registroHelpdesk: true, capturaUrl: true, grabacionUrl: true, acuerdosCierre: true, proximaAccion: true, proximaFecha: true },
  });
  const map = new Map<string, { proximaFecha: Date | null; min: (typeof rows)[number] }>();
  for (const r of rows) {
    if (!map.has(r.planInduccionId)) map.set(r.planInduccionId, { proximaFecha: r.proximaFecha, min: r });
  }
  return map;
}
