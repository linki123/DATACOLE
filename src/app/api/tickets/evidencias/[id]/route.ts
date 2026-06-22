import { errorResponse } from "@/lib/route-helpers";
import { descargarAdjuntoTicket } from "@/modules/tickets/services/adjunto-service";

/** Descarga protegida de un adjunto de ticket; no revela rutas físicas ni storageKey. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  try {
    const { id } = await params;
    const { nombre, tipoMime, buffer } = await descargarAdjuntoTicket(id);
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": tipoMime,
        "Content-Length": String(buffer.length),
        "Content-Disposition": `attachment; filename="${nombre}"; filename*=UTF-8''${encodeURIComponent(nombre)}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
