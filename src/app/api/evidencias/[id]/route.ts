import { errorResponse } from "@/lib/route-helpers";
import { descargarEvidencia } from "@/modules/evidencias/services/evidencia-service";

/**
 * Descarga protegida: re-verifica autorización y acceso al plan, recupera el
 * archivo por `StorageProvider` y lo devuelve con `Content-Disposition`. Nunca
 * revela rutas físicas ni el `storageKey`.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  try {
    const { id } = await params;
    const { nombre, tipoMime, buffer } = await descargarEvidencia(id);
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
