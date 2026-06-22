import { errorResponse } from "@/lib/route-helpers";
import { enforceRateLimit } from "@/lib/rate-limit-http";
import { RATE_RULES } from "@/modules/rate-limit/services/rate-limit-service";
import { subirEvidencia } from "@/modules/evidencias/services/evidencia-service";

export const runtime = "nodejs";

/**
 * Subida de evidencias por ruta dedicada (no usa Server Actions, para no elevar
 * `serverActions.bodySizeLimit` global). Verifica sesión/permiso/acceso, valida
 * tamaño/extensión/MIME, genera un storageKey aleatorio y guarda solo metadatos.
 */
export async function POST(req: Request): Promise<Response> {
  const limited = await enforceRateLimit(req, RATE_RULES.fileUpload);
  if (limited) return limited;
  try {
    const form = await req.formData();
    const planId = String(form.get("planId") ?? "");
    const tareaIdRaw = form.get("tareaId");
    const tareaId = tareaIdRaw && String(tareaIdRaw) !== "" ? String(tareaIdRaw) : undefined;
    const file = form.get("file");
    if (!(file instanceof File)) {
      return Response.json({ error: "Debes adjuntar un archivo." }, { status: 400 });
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const { id } = await subirEvidencia({
      planId,
      tareaId,
      file: { nombre: file.name, tipoMime: file.type, tamanoBytes: file.size, buffer },
    });
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
