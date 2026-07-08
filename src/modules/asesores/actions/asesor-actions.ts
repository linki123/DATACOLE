"use server";

import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import { actualizarMaxColegiosSchema } from "@/modules/asesores/schemas/asesor-schema";
import { actualizarMaxColegios } from "@/modules/asesores/services/asesor-service";
import type { ActionResult } from "@/types";

export async function actualizarMaxColegiosAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const asesorProfileId = String(formData.get("asesorProfileId") ?? "");
  const raw = Number(formData.get("maxColegios"));
  if (!Number.isFinite(raw)) {
    return { ok: false, error: { code: "VALIDATION", message: "Indica un número válido." } };
  }
  const parsed = actualizarMaxColegiosSchema.safeParse({ maxColegios: raw });
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Revisa el valor.", fieldErrors: zodFieldErrors(parsed.error.issues) },
    };
  }

  try {
    await actualizarMaxColegios({ asesorProfileId, maxColegios: parsed.data.maxColegios });
  } catch (error) {
    return failFromError(error);
  }

  revalidatePath(`/asesores/${asesorProfileId}`);
  revalidatePath("/asesores");
  return { ok: true, data: undefined };
}
