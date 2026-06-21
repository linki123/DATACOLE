"use server";

import { revalidatePath } from "next/cache";
import { failFromError } from "@/lib/action-helpers";
import { assignColegio } from "@/modules/asignaciones/services/asignacion-service";
import type { ActionResult } from "@/types";

export async function assignColegioAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const asesorProfileId = String(formData.get("asesorProfileId") ?? "");
  const colegioId = String(formData.get("colegioId") ?? "");
  if (!asesorProfileId || !colegioId) {
    return { ok: false, error: { code: "VALIDATION", message: "Selecciona un colegio." } };
  }

  try {
    await assignColegio({ asesorProfileId, colegioId });
  } catch (error) {
    return failFromError(error);
  }

  revalidatePath(`/asesores/${asesorProfileId}`);
  revalidatePath("/asesores");
  return { ok: true, data: undefined };
}
