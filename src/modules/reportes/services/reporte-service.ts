import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { reportesMaxFilas } from "@/lib/env";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { computeDashboard, resolverAlcance } from "@/modules/dashboard/services/dashboard-service";
import type { Alcance, DashboardData, DashboardFiltros } from "@/modules/dashboard/types";
import * as repo from "@/modules/reportes/repositories/reportes-repository";
import { REPORTE_LABEL, type Reporte, type ReporteFormato, type ReporteTabla, type ReporteTipo } from "@/modules/reportes/types";

function alcanceTexto(scope: Alcance): string {
  if (scope.colegioIds === null) return "Global";
  return `Restringido (${scope.colegioIds.length} colegio[s])`;
}

function tablasEjecutivo(data: DashboardData, carga: ReporteTabla): ReporteTabla[] {
  const kpis: ReporteTabla = {
    titulo: "Indicadores principales",
    columnas: [
      { key: "indicador", header: "Indicador" },
      { key: "valor", header: "Valor" },
    ],
    filas: [
      { indicador: "Colegios activos", valor: data.colegios.activos },
      { indicador: "Colegios sin asesor", valor: data.colegios.sinAsignar },
      { indicador: "Colegios sin diagnóstico", valor: data.diagnostico.sinDiagnostico },
      { indicador: "Diagnósticos finalizados (periodo)", valor: data.diagnostico.finalizadosPeriodo },
      { indicador: "Rutas de inducciones activas", valor: data.recuperacion.activos },
      { indicador: "Rutas atrasadas", valor: data.recuperacion.atrasados },
      { indicador: "Criterios de inducción pendientes", valor: data.recuperacion.criteriosPendientes },
      { indicador: "Acuerdos vencidos", valor: data.crm.acuerdosVencidos },
      { indicador: "Reuniones próximas", valor: data.crm.reunionesProximas },
    ],
  };
  const conteo = (titulo: string, datos: { etiqueta: string; total: number }[]): ReporteTabla => ({
    titulo,
    columnas: [
      { key: "etiqueta", header: "Categoría" },
      { key: "total", header: "Total" },
    ],
    filas: datos.map((d) => ({ etiqueta: d.etiqueta, total: d.total })),
  });
  return [
    kpis,
    conteo("Distribución de salud (último diagnóstico)", data.diagnostico.distribucionNivelActual),
    conteo("Colegios por estado", data.colegios.porEstado),
    carga,
  ];
}

/**
 * Construye el reporte solicitado. Reutiliza la resolución de alcance del dashboard
 * (mismo aislamiento del asesor) y exige `reportes.exportar`. Devuelve también el
 * `actorId` para auditar la exportación SOLO si la generación del archivo termina bien.
 */
export async function getReporte(tipo: ReporteTipo, filtros: DashboardFiltros): Promise<{ reporte: Reporte; actorId: string }> {
  const actor = await requirePermission("reportes.exportar");
  const scope = await resolverAlcance(actor, filtros);
  const limit = reportesMaxFilas();

  let tablas: ReporteTabla[];
  switch (tipo) {
    case "colegios":
      tablas = await repo.reporteColegios(prisma, scope, filtros, limit);
      break;
    case "diagnosticos":
      tablas = await repo.reporteDiagnosticos(prisma, scope, filtros, limit);
      break;
    case "recuperacion":
      tablas = await repo.reporteRecuperacion(prisma, scope, filtros, limit);
      break;
    case "crm":
      tablas = await repo.reporteCrm(prisma, scope, filtros, limit);
      break;
    case "ejecutivo": {
      const data = await computeDashboard(scope, filtros);
      const carga = await repo.cargaPorAsesor(prisma, scope, limit);
      tablas = tablasEjecutivo(data, carga);
      break;
    }
  }

  return {
    actorId: actor.id,
    reporte: { tipo, titulo: `Reporte de ${REPORTE_LABEL[tipo]}`, generadoEn: new Date(), alcance: alcanceTexto(scope), tablas },
  };
}

/** Registra la exportación en auditoría (llamar SOLO tras generar el archivo con éxito). */
export async function registrarExportacion(input: { actorId: string; tipo: ReporteTipo; formato: ReporteFormato; filas: number }): Promise<void> {
  await recordAudit(prisma, {
    actorUserId: input.actorId,
    action: "INSERT",
    entity: "ReporteExportacion",
    after: { tipo: input.tipo, formato: input.formato, filas: input.filas },
  });
}

/** Total de filas del reporte (para auditoría). */
export function contarFilas(reporte: Reporte): number {
  return reporte.tablas.reduce((acc, t) => acc + t.filas.length, 0);
}
