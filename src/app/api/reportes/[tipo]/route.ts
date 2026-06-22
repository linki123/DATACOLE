import { errorResponse } from "@/lib/route-helpers";
import { enforceRateLimit } from "@/lib/rate-limit-http";
import { RATE_RULES } from "@/modules/rate-limit/services/rate-limit-service";
import type { DashboardFiltros } from "@/modules/dashboard/types";
import { contarFilas, getReporte, registrarExportacion } from "@/modules/reportes/services/reporte-service";
import { generarPdf } from "@/modules/reportes/generadores/pdf";
import { generarXlsx } from "@/modules/reportes/generadores/excel";
import { nombreArchivoSeguro } from "@/modules/reportes/generadores/sanitize";
import { isReporteFormato, isReporteTipo } from "@/modules/reportes/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIME = {
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
} as const;

function parseFiltros(sp: URLSearchParams): DashboardFiltros {
  const one = (k: string): string | undefined => {
    const v = sp.get(k);
    return v && v.trim() ? v.trim() : undefined;
  };
  const date = (k: string): Date | undefined => {
    const v = one(k);
    if (!v) return undefined;
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? undefined : d;
  };
  return {
    desde: date("desde"),
    hasta: date("hasta"),
    colegioId: one("colegioId"),
    asesorProfileId: one("asesorProfileId"),
    ciudad: one("ciudad"),
    estadoColegioId: one("estadoColegioId"),
    estadoTicket: one("estadoTicket"),
    prioridadId: one("prioridadId"),
    nivelCode: one("nivelCode"),
  };
}

/**
 * Descarga de reportes (PDF/XLSX) en streaming/memoria. Autorización en servidor
 * (`reportes.exportar`) + aislamiento del asesor (vía alcance del dashboard) +
 * rate limit + límite de filas. Nombre de archivo seguro fijado por el servidor.
 */
export async function GET(req: Request, { params }: { params: Promise<{ tipo: string }> }): Promise<Response> {
  const limited = await enforceRateLimit(req, RATE_RULES.reportes);
  if (limited) return limited;
  try {
    const { tipo } = await params;
    if (!isReporteTipo(tipo)) return Response.json({ error: "Tipo de reporte no válido." }, { status: 404 });

    const url = new URL(req.url);
    const formato = url.searchParams.get("format") ?? "pdf";
    if (!isReporteFormato(formato)) return Response.json({ error: "Formato no válido (usa pdf o xlsx)." }, { status: 400 });

    const { reporte, actorId } = await getReporte(tipo, parseFiltros(url.searchParams));
    const buffer = formato === "xlsx" ? await generarXlsx(reporte) : await generarPdf(reporte);

    // Auditar SOLO tras generar el archivo con éxito.
    await registrarExportacion({ actorId, tipo, formato, filas: contarFilas(reporte) });

    const filename = nombreArchivoSeguro(`reporte_${tipo}_${reporte.generadoEn.toISOString().slice(0, 10)}`, formato);
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": MIME[formato],
        "Content-Length": String(buffer.length),
        "Content-Disposition": `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
