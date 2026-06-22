import { prisma } from "@/lib/prisma";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import type { DbClient } from "@/lib/db";
import type { Alcance, Conteo } from "@/modules/dashboard/types";

/**
 * Repositorio de lectura del dashboard. Aislamiento por alcance aplicado ANTES de
 * agregar. SQL siempre parametrizado (Prisma.sql + Prisma.join). `colegioIds=null`
 * ⇒ global; arreglo ⇒ restringido (vacío ⇒ el servicio corta y devuelve ceros).
 */

function scopeColegio(scope: Alcance) {
  return scope.colegioIds ? { id: { in: scope.colegioIds } } : {};
}
function scopeEntidad(scope: Alcance) {
  return scope.colegioIds ? { colegioId: { in: scope.colegioIds } } : {};
}
function scopeSql(scope: Alcance, col: Prisma.Sql): Prisma.Sql {
  if (!scope.colegioIds) return Prisma.empty;
  return Prisma.sql`AND ${col} IN (${Prisma.join(scope.colegioIds)})`;
}

// ---------- Colegios ----------
export async function colegiosActivos(db: DbClient, scope: Alcance): Promise<number> {
  return db.colegio.count({ where: { deletedAt: null, activo: true, ...scopeColegio(scope) } });
}
export async function colegiosAsignadosYSin(db: DbClient, scope: Alcance): Promise<{ asignados: number; sinAsignar: number }> {
  const base = { deletedAt: null, activo: true, ...scopeColegio(scope) };
  const asignados = await db.colegio.count({ where: { ...base, asignaciones: { some: { activo: true, deletedAt: null } } } });
  const total = await db.colegio.count({ where: base });
  return { asignados, sinAsignar: total - asignados };
}
export async function colegiosPorEstado(db: DbClient, scope: Alcance): Promise<Conteo[]> {
  const grupos = await db.colegio.groupBy({ by: ["estadoId"], where: { deletedAt: null, activo: true, ...scopeColegio(scope) }, _count: { _all: true } });
  const estados = await db.estadoColegio.findMany({ where: { deletedAt: null }, select: { id: true, nombre: true } });
  const nombre = new Map(estados.map((e) => [e.id, e.nombre]));
  return grupos.map((g) => ({ etiqueta: g.estadoId ? (nombre.get(g.estadoId) ?? "Desconocido") : "Sin estado", total: g._count._all }));
}
export async function colegiosPorCiudad(db: DbClient, scope: Alcance): Promise<Conteo[]> {
  const grupos = await db.colegio.groupBy({ by: ["ciudad"], where: { deletedAt: null, activo: true, ...scopeColegio(scope) }, _count: { _all: true } });
  return grupos.map((g) => ({ etiqueta: g.ciudad ?? "Sin ciudad", total: g._count._all })).sort((a, b) => b.total - a.total);
}
export async function colegiosSinDiagnostico(db: DbClient, scope: Alcance): Promise<number> {
  return db.colegio.count({ where: { deletedAt: null, activo: true, ...scopeColegio(scope), diagnosticos: { none: { estado: "FINALIZADO", deletedAt: null } } } });
}
export async function contactosPrincipalesFaltantes(db: DbClient, scope: Alcance): Promise<number> {
  return db.colegio.count({ where: { deletedAt: null, activo: true, ...scopeColegio(scope), contactos: { none: { esPrincipal: true, activo: true, deletedAt: null } } } });
}

// ---------- Diagnóstico ----------
/** Distribución del ÚLTIMO diagnóstico FINALIZADO por colegio (hasta `hasta` si se indica). */
export async function distribucionUltimoNivel(db: PrismaClient, scope: Alcance, hasta: Date | null): Promise<Conteo[]> {
  const cond = Prisma.sql`estado = 'FINALIZADO' AND "deletedAt" IS NULL ${hasta ? Prisma.sql`AND "finalizadoAt" <= ${hasta}` : Prisma.empty} ${scopeSql(scope, Prisma.sql`"colegioId"`)}`;
  const rows = await db.$queryRaw<Array<{ nivel: string | null; nombre: string | null; total: bigint }>>(Prisma.sql`
    SELECT t."nivelCode" AS nivel, t."nivelNombre" AS nombre, COUNT(*) AS total
    FROM (
      SELECT DISTINCT ON ("colegioId") "colegioId", "nivelCode", "nivelNombre"
      FROM "Diagnostico"
      WHERE ${cond}
      ORDER BY "colegioId", "finalizadoAt" DESC, id DESC
    ) t
    GROUP BY t."nivelCode", t."nivelNombre"
  `);
  return rows.map((r) => ({ etiqueta: r.nombre ?? r.nivel ?? "Sin nivel", total: Number(r.total) }));
}
export async function diagnosticosBorrador(db: DbClient, scope: Alcance): Promise<number> {
  return db.diagnostico.count({ where: { estado: "BORRADOR", deletedAt: null, ...scopeEntidad(scope) } });
}
export async function diagnosticosFinalizadosPeriodo(db: DbClient, scope: Alcance, desde: Date | null, hasta: Date | null): Promise<number> {
  return db.diagnostico.count({
    where: { estado: "FINALIZADO", deletedAt: null, ...scopeEntidad(scope), ...(desde || hasta ? { finalizadoAt: { ...(desde ? { gte: desde } : {}), ...(hasta ? { lte: hasta } : {}) } } : {}) },
  });
}

// ---------- Recuperación ----------
export async function recuperacionResumen(db: DbClient, scope: Alcance, ahora: Date) {
  const where = { deletedAt: null, ...scopeEntidad(scope) };
  const grupos = await db.planRecuperacion.groupBy({ by: ["estado"], where, _count: { _all: true } });
  const conteo = (estados: string[]) => grupos.filter((g) => estados.includes(g.estado)).reduce((s, g) => s + g._count._all, 0);
  const avg = await db.planRecuperacion.aggregate({ where: { ...where, estado: { in: ["ABIERTO", "EN_PROGRESO"] } }, _avg: { progreso: true } });
  const atrasados = await db.planRecuperacion.count({ where: { ...where, estado: { in: ["ABIERTO", "EN_PROGRESO"] }, fechaObjetivo: { not: null, lt: ahora } } });
  const tareasVencidas = await db.tareaPlan.count({
    where: { deletedAt: null, avance: { lt: 100 }, proximaFecha: { not: null, lt: ahora }, planInduccion: { deletedAt: null, plan: { deletedAt: null, estado: { in: ["ABIERTO", "EN_PROGRESO"] }, ...scopeEntidad(scope) } } },
  });
  return {
    activos: conteo(["ABIERTO", "EN_PROGRESO"]),
    cerrados: conteo(["CERRADO"]),
    cancelados: conteo(["CANCELADO"]),
    progresoPromedio: avg._avg.progreso ? Math.round(Number(avg._avg.progreso) * 100) / 100 : 0,
    atrasados,
    tareasVencidas,
  };
}

// ---------- CRM ----------
export async function crmResumen(db: DbClient, scope: Alcance, ahora: Date, desde: Date | null, hasta: Date | null) {
  const e = scopeEntidad(scope);
  const proximas = new Date(ahora.getTime() + 7 * 24 * 3_600_000);
  const [reunionesProgramadas, reunionesRealizadasPeriodo, reunionesProximas, acuerdosPendientes, acuerdosVencidos] = await Promise.all([
    db.reunion.count({ where: { deletedAt: null, estado: "PROGRAMADA", ...e } }),
    db.reunion.count({ where: { deletedAt: null, estado: "REALIZADA", ...e, ...(desde || hasta ? { fecha: { ...(desde ? { gte: desde } : {}), ...(hasta ? { lte: hasta } : {}) } } : {}) } }),
    db.reunion.count({ where: { deletedAt: null, estado: "PROGRAMADA", fecha: { gte: ahora, lte: proximas }, ...e } }),
    db.acuerdo.count({ where: { deletedAt: null, estado: { in: ["PENDIENTE", "EN_PROGRESO"] }, ...e } }),
    db.acuerdo.count({ where: { deletedAt: null, estado: { in: ["PENDIENTE", "EN_PROGRESO"] }, fechaLimite: { not: null, lt: ahora }, ...e } }),
  ]);
  return { reunionesProgramadas, reunionesRealizadasPeriodo, reunionesProximas, acuerdosPendientes, acuerdosVencidos };
}

// ---------- Tickets / SLA ----------
export async function ticketsPorEstado(db: DbClient, scope: Alcance): Promise<Conteo[]> {
  const grupos = await db.ticket.groupBy({ by: ["estado"], where: { deletedAt: null, ...scopeEntidad(scope) }, _count: { _all: true } });
  return grupos.map((g) => ({ etiqueta: g.estado, total: g._count._all }));
}
export async function ticketsSinResponsable(db: DbClient, scope: Alcance): Promise<number> {
  return db.ticket.count({ where: { deletedAt: null, estado: { in: ["ABIERTO", "ASIGNADO", "EN_PROGRESO"] }, asignadoUserId: null, ...scopeEntidad(scope) } });
}
export async function ticketsVencidos(db: DbClient, scope: Alcance, ahora: Date): Promise<number> {
  return db.ticket.count({ where: { deletedAt: null, estado: { in: ["ABIERTO", "ASIGNADO", "EN_PROGRESO"] }, fechaResolucion: null, fechaLimite: { lt: ahora }, ...scopeEntidad(scope) } });
}

export type SlaAgregado = {
  resTotal: number;
  resCumplidos: number;
  resAvgHoras: number | null;
  prTotal: number;
  prCumplidos: number;
  prAvgHoras: number | null;
};

/** Métricas SLA agregadas en PostgreSQL (excluye cancelados; compara fechas persistidas). */
export async function slaAgregado(db: PrismaClient, scope: Alcance, desde: Date | null, hasta: Date | null): Promise<SlaAgregado> {
  const periodo = Prisma.sql`${desde ? Prisma.sql`AND "createdAt" >= ${desde}` : Prisma.empty} ${hasta ? Prisma.sql`AND "createdAt" <= ${hasta}` : Prisma.empty}`;
  const rows = await db.$queryRaw<Array<{ res_total: bigint; res_cumplidos: bigint; res_avg: number | null; pr_total: bigint; pr_cumplidos: bigint; pr_avg: number | null }>>(Prisma.sql`
    SELECT
      COUNT(*) FILTER (WHERE "fechaResolucion" IS NOT NULL) AS res_total,
      COUNT(*) FILTER (WHERE "fechaResolucion" IS NOT NULL AND "fechaResolucion" <= "fechaLimite") AS res_cumplidos,
      AVG(EXTRACT(EPOCH FROM ("fechaResolucion" - "createdAt")) / 3600.0) FILTER (WHERE "fechaResolucion" IS NOT NULL) AS res_avg,
      COUNT(*) FILTER (WHERE "fechaLimitePrimeraRespuesta" IS NOT NULL AND "fechaPrimeraRespuesta" IS NOT NULL) AS pr_total,
      COUNT(*) FILTER (WHERE "fechaLimitePrimeraRespuesta" IS NOT NULL AND "fechaPrimeraRespuesta" IS NOT NULL AND "fechaPrimeraRespuesta" <= "fechaLimitePrimeraRespuesta") AS pr_cumplidos,
      AVG(EXTRACT(EPOCH FROM ("fechaPrimeraRespuesta" - "createdAt")) / 3600.0) FILTER (WHERE "fechaPrimeraRespuesta" IS NOT NULL) AS pr_avg
    FROM "Ticket"
    WHERE "deletedAt" IS NULL AND estado <> 'CANCELADO' ${periodo} ${scopeSql(scope, Prisma.sql`"colegioId"`)}
  `);
  const r = rows[0];
  const num = (v: number | null) => (v === null ? null : Math.round(Number(v) * 100) / 100);
  return {
    resTotal: Number(r.res_total),
    resCumplidos: Number(r.res_cumplidos),
    resAvgHoras: num(r.res_avg),
    prTotal: Number(r.pr_total),
    prCumplidos: Number(r.pr_cumplidos),
    prAvgHoras: num(r.pr_avg),
  };
}

// ---------- Resolución del alcance (aislamiento del asesor) ----------
export async function colegioIdsDeAsesor(profileId: string, db: DbClient = prisma): Promise<string[]> {
  const rows = await db.asignacionColegio.findMany({ where: { asesorProfileId: profileId, activo: true, deletedAt: null }, select: { colegioId: true } });
  return rows.map((r) => r.colegioId);
}

/**
 * Resuelve los colegios concretos del alcance aplicando filtros de dimensión. Con
 * `baseIds` restringido (asesor), los filtros nunca amplían el alcance: la
 * intersección con `id IN baseIds` lo impide.
 */
export async function resolverColegioIds(
  db: DbClient,
  opts: { baseIds: string[] | null; colegioId?: string; ciudad?: string; estadoColegioId?: string; asesorProfileId?: string },
): Promise<string[]> {
  // Las dos restricciones sobre `id` (alcance base + filtro de colegio) se combinan
  // con AND para que el filtro NUNCA amplíe el alcance (no se sobreescribe la clave).
  const and: Prisma.ColegioWhereInput[] = [];
  if (opts.baseIds) and.push({ id: { in: opts.baseIds } });
  if (opts.colegioId) and.push({ id: opts.colegioId });
  const rows = await db.colegio.findMany({
    where: {
      deletedAt: null,
      ...(and.length ? { AND: and } : {}),
      ...(opts.ciudad ? { ciudad: opts.ciudad } : {}),
      ...(opts.estadoColegioId ? { estadoId: opts.estadoColegioId } : {}),
      ...(opts.asesorProfileId ? { asignaciones: { some: { asesorProfileId: opts.asesorProfileId, activo: true, deletedAt: null } } } : {}),
    },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}
