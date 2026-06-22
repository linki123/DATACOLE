import { requirePermission } from "@/lib/permissions";
import { errorResponse } from "@/lib/route-helpers";
import { generarPlantilla } from "@/modules/importacion/plantilla";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Descarga de la plantilla de importación (XLSX por defecto, CSV con ?formato=csv). */
export async function GET(req: Request): Promise<Response> {
  try {
    await requirePermission("colegios.importar");
    const formato = new URL(req.url).searchParams.get("formato") === "csv" ? "csv" : "xlsx";
    const { buffer, filename, contentType } = await generarPlantilla(formato);
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(buffer.length),
        "Content-Disposition": `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
