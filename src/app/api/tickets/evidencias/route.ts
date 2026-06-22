import { errorResponse } from "@/lib/route-helpers";
import { subirAdjuntoTicket } from "@/modules/tickets/services/adjunto-service";

/** Subida de adjuntos de ticket por ruta dedicada (reutiliza StorageProvider/upload-core). */
export async function POST(req: Request): Promise<Response> {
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
