import { errorResponse } from "@/lib/route-helpers";
import { enforceRateLimit } from "@/lib/rate-limit-http";
import { RATE_RULES } from "@/modules/rate-limit/services/rate-limit-service";
import { subirAdjuntoTicket } from "@/modules/tickets/services/adjunto-service";

export const runtime = "nodejs";

/** Subida de adjuntos de ticket por ruta dedicada (reutiliza StorageProvider/upload-core). */
export async function POST(req: Request): Promise<Response> {
  const limited = await enforceRateLimit(req, RATE_RULES.fileUpload);
  if (limited) return limited;
  try {
    const form = await req.formData();
    const ticketId = String(form.get("ticketId") ?? "");
    const file = form.get("file");
    if (!(file instanceof File)) {
      return Response.json({ error: "Debes adjuntar un archivo." }, { status: 400 });
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const { id } = await subirAdjuntoTicket({ ticketId, file: { nombre: file.name, tipoMime: file.type, tamanoBytes: file.size, buffer } });
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
