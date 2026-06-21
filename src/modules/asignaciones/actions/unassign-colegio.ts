"use server";

import { revalidatePath } from "next/cache";
import { failFromError } from "@/lib/action-helpers";
import { unassignColegio } from "@/modules/asignaciones/services/asignacion-service";
import type { ActionResult } from "@/types";

export async function unassignColegioAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const asignacionId = String(formData.get("asignacionId") ?? "");
  const asesorProfileId = String(formData.get("asesorProfileId") ?? "");
  if (!asignacionId) {
    return { ok: false, error: { code: "VALIDATION", message: "Asignación inválida." } };
  }

  try {
    await unassignColegio({ asignacionId });
  } catch (error) {
    return failFromError(error);
  }

  if (asesorProfileId) revalidatePath(`/asesores/${asesorProfileId}`);
  revalidatePath("/asesores");
  return { ok: true, data: undefined };
}
