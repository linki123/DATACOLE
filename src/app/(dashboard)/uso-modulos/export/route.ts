import { NextResponse } from "next/server";
import { construirCsv } from "@/modules/uso-modulos/export";
import { getRegistrosExport, type UsoFiltros } from "@/modules/uso-modulos/services/uso-modulo-service";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const periodo = sp.get("periodo") ?? "";
  const pm = /^(\d{4})-(\d{2})$/.exec(periodo);
  const filtros: UsoFiltros = {
    colegioId: sp.get("colegioId") || undefined, moduloId: sp.get("moduloId") || undefined, fuente: sp.get("fuente") || undefined,
    anio: pm ? Number(pm[1]) : undefined, mes: pm ? Number(pm[2]) : undefined,
  };
  try {
    const { headers, filas } = await getRegistrosExport(filtros); // respeta alcance/permisos
    const csv = construirCsv(headers, filas);
    return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="uso-modulos.csv"' } });
  } catch {
    return new NextResponse("No autorizado", { status: 403 });
  }
}
