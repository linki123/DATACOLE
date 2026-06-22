import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { NotFoundError } from "@/lib/errors";
import { resolverRestriccionAsesor } from "@/modules/asesores/isolation";
import { findColegioAccesible } from "@/modules/colegios/access";
import * as repo from "@/modules/dashboard/repositories/perfil360-repository";
import type { ActividadItem } from "@/modules/dashboard/repositories/perfil360-repository";

export type Resumen360 = {
  ultimoDiagnostico: { id: string; nivelCode: string | null; nivelNombre: string | null; porcentaje: number | null; finalizadoAt: Date | null } | null;
  historialDiagnosticos: number;
  planActivo: { id: string; estado: string; progreso: number } | null;
  proximasTareas: { id: string; titulo: string; proximaFecha: Date | null; avance: number }[];
  ticketsAbiertos: number;
  ticketsVencidos: number;
  alertasActivas: number;
  actividadReciente: ActividadItem[];
};

/**
 * Servicio agregador del perfil 360: UNA comprobación central de acceso al colegio
 * (con aislamiento del asesor) y luego resúmenes acotados por sección (sin N+1).
 */
export async function getResumen360(colegioId: string): Promise<Resumen360> {
  const actor = await requirePermission("colegios.ver");
  const restriccion = await resolverRestriccionAsesor(actor);
  if (restriccion === "none") throw new NotFoundError("El colegio no existe.");
  const colegio = await findColegioAccesible(colegioId, prisma, { restrictToAsesorProfileId: restriccion });
  if (!colegio) throw new NotFoundError("El colegio no existe.");

  const ahora = new Date();
  const [ultimo, historial, plan, proximasTareas, tickets, alertasActivas, actividadReciente] = await Promise.all([
    repo.ultimoDiagnostico(colegioId),
    repo.historialDiagnosticosCount(colegioId),
    repo.planActivo(colegioId),
    repo.proximasTareas(colegioId),
    repo.ticketsResumen(colegioId, ahora),
    repo.alertasActivasCount(colegioId),
    repo.actividadReciente(colegioId),
  ]);

  return {
    ultimoDiagnostico: ultimo ? { id: ultimo.id, nivelCode: ultimo.nivelCode, nivelNombre: ultimo.nivelNombre, porcentaje: ultimo.porcentaje !== null ? Number(ultimo.porcentaje) : null, finalizadoAt: ultimo.finalizadoAt } : null,
    historialDiagnosticos: historial,
    planActivo: plan ? { id: plan.id, estado: plan.estado, progreso: Number(plan.progreso) } : null,
    proximasTareas,
    ticketsAbiertos: tickets.abiertos,
    ticketsVencidos: tickets.vencidos,
    alertasActivas,
    actividadReciente,
  };
}
