import { NextResponse } from "next/server";
import { NotFoundError } from "@/lib/errors";
import { construirCsv } from "@/modules/uso-modulos/export";
import { getErroresLote } from "@/modules/uso-modulos/services/uso-modulo-service";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let errores;
  try {
    errores = await getErroresLote(id); // valida permiso uso_modulos.importar + existencia
  } catch (e) {
    if (e instanceof NotFoundError) return new NextResponse("No encontrado", { status: 404 });
    return new NextResponse("No autorizado", { status: 403 });
  }
  const csv = construirCsv(["fila", "columna", "valor", "codigo_error", "mensaje"], errores.map((e) => [e.fila, e.columna, e.valor, e.codigo, e.mensaje]));
  return new NextResponse(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="errores-importacion-${id.slice(0, 8)}.csv"` },
  });
}
