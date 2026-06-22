import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { hasPermission, type CurrentUser } from "@/lib/rbac";
import { findActiveProfileByUserId } from "@/modules/asesores/repositories/asesor-repository";
import * as repo from "@/modules/dashboard/repositories/dashboard-repository";
import type { Alcance, DashboardData, DashboardFiltros } from "@/modules/dashboard/types";

function dashboardEnCero(global: boolean): DashboardData {
  return {
    alcanceGlobal: global,
    colegios: { activos: 0, asignados: 0, sinAsignar: 0, porEstado: [], porCiudad: [] },
    diagnostico: { distribucionNivelActual: [], sinDiagnostico: 0, borradores: 0, finalizadosPeriodo: 0 },
    recuperacion: { activos: 0, cerrados: 0, cancelados: 0, progresoPromedio: 0, atrasados: 0, tareasVencidas: 0 },
    crm: { reunionesProgramadas: 0, reunionesRealizadasPeriodo: 0, reunionesProximas: 0, acuerdosPendientes: 0, acuerdosVencidos: 0, contactosPrincipalesFaltantes: 0 },
    tickets: { porEstado: [], sinResponsable: 0, vencidos: 0, cumplimientoResolucion: { cumplidos: 0, total: 0 }, cumplimientoPrimeraRespuesta: { cumplidos: 0, total: 0 }, promedioResolucionHoras: null, promedioPrimeraRespuestaHoras: null },
  };
}

/**
 * Resuelve el alcance del usuario. Un usuario sin `dashboard.global` queda
 * restringido a sus colegios asignados; los filtros nunca amplían ese alcance.
 * Exportado para reutilizarse en Reportes (Fase 10) con el MISMO aislamiento.
 */
export async function resolverAlcance(actor: CurrentUser, filtros: DashboardFiltros): Promise<Alcance> {
  const global = hasPermission(actor, "dashboard.global");
  let baseIds: string[] | null = null;
  if (!global) {
    const profile = await findActiveProfileByUserId(actor.id);
    baseIds = profile ? await repo.colegioIdsDeAsesor(profile.id) : [];
  }
  const narrowing = Boolean(filtros.colegioId || filtros.ciudad || filtros.estadoColegioId || filtros.asesorProfileId);
  if (global && !narrowing) return { global, colegioIds: null };
  const colegioIds = await repo.resolverColegioIds(prisma, {
    baseIds,
    colegioId: filtros.colegioId,
    ciudad: filtros.ciudad,
    estadoColegioId: filtros.estadoColegioId,
    asesorProfileId: filtros.asesorProfileId,
  });
  return { global, colegioIds };
}

export async function getDashboard(filtros: DashboardFiltros): Promise<DashboardData> {
  const actor = await requirePermission("dashboard.ver");
  const scope = await resolverAlcance(actor, filtros);
  return computeDashboard(scope, filtros);
}

/**
 * Calcula los indicadores para un alcance ya resuelto (sin re-verificar permisos).
 * Lo usa `getDashboard` y el reporte ejecutivo (Fase 10), evitando duplicar cálculos.
 */
export async function computeDashboard(scope: Alcance, filtros: DashboardFiltros): Promise<DashboardData> {
  // Alcance restringido a un conjunto vacío → ceros (sin consultas pesadas).
  if (scope.colegioIds !== null && scope.colegioIds.length === 0) return dashboardEnCero(scope.global);

  const ahora = new Date();
  const desde = filtros.desde ?? null;
  const hasta = filtros.hasta ?? null;

  const [activos, asignadosYSin, porEstado, porCiudad, distribucionNivelActual, sinDiagnostico, borradores, finalizadosPeriodo, recuperacion, crm, contactosPrincipalesFaltantes, porEstadoTicket, sinResponsable, vencidos, sla] =
    await Promise.all([
      repo.colegiosActivos(prisma, scope),
      repo.colegiosAsignadosYSin(prisma, scope),
      repo.colegiosPorEstado(prisma, scope),
      repo.colegiosPorCiudad(prisma, scope),
      repo.distribucionUltimoNivel(prisma, scope, hasta),
      repo.colegiosSinDiagnostico(prisma, scope),
      repo.diagnosticosBorrador(prisma, scope),
      repo.diagnosticosFinalizadosPeriodo(prisma, scope, desde, hasta),
      repo.recuperacionResumen(prisma, scope, ahora),
      repo.crmResumen(prisma, scope, ahora, desde, hasta),
      repo.contactosPrincipalesFaltantes(prisma, scope),
      repo.ticketsPorEstado(prisma, scope),
      repo.ticketsSinResponsable(prisma, scope),
      repo.ticketsVencidos(prisma, scope, ahora),
      repo.slaAgregado(prisma, scope, desde, hasta),
    ]);

  return {
    alcanceGlobal: scope.global,
    colegios: { activos, asignados: asignadosYSin.asignados, sinAsignar: asignadosYSin.sinAsignar, porEstado, porCiudad },
    diagnostico: { distribucionNivelActual, sinDiagnostico, borradores, finalizadosPeriodo },
    recuperacion,
    crm: { ...crm, contactosPrincipalesFaltantes },
    tickets: {
      porEstado: porEstadoTicket,
      sinResponsable,
      vencidos,
      cumplimientoResolucion: { cumplidos: sla.resCumplidos, total: sla.resTotal },
      cumplimientoPrimeraRespuesta: { cumplidos: sla.prCumplidos, total: sla.prTotal },
      promedioResolucionHoras: sla.resAvgHoras,
      promedioPrimeraRespuestaHoras: sla.prAvgHoras,
    },
  };
}

/** Catálogos para los selectores de filtro del dashboard (según alcance). */
export async function getOpcionesFiltro(): Promise<{ global: boolean; asesores: { id: string; nombre: string }[]; ciudades: string[]; estados: { id: string; nombre: string }[] }> {
  const actor = await requirePermission("dashboard.ver");
  const global = hasPermission(actor, "dashboard.global");
  if (!global) return { global, asesores: [], ciudades: [], estados: [] };
  const [estados, ciudadesRaw, asesores] = await Promise.all([
    prisma.estadoColegio.findMany({ where: { deletedAt: null, activo: true }, select: { id: true, nombre: true }, orderBy: { orden: "asc" } }),
    prisma.colegio.findMany({ where: { deletedAt: null, activo: true, ciudad: { not: null } }, select: { ciudad: true }, distinct: ["ciudad"], orderBy: { ciudad: "asc" } }),
    prisma.asesorProfile.findMany({ where: { deletedAt: null, user: { isActive: true, deletedAt: null } }, select: { id: true, user: { select: { name: true } } }, orderBy: { user: { name: "asc" } } }),
  ]);
  return {
    global,
    asesores: asesores.map((a) => ({ id: a.id, nombre: a.user.name })),
    ciudades: ciudadesRaw.map((c) => c.ciudad as string),
    estados,
  };
}
