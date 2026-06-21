"use server";

import { revalidatePath } from "next/cache";
import { failFromError } from "@/lib/action-helpers";
import { setColegioActive } from "@/modules/colegios/services/colegio-service";
import type { ActionResult } from "@/types";

export async function setColegioActiveAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  const activo = String(formData.get("activo") ?? "") === "true";

  try {
    await setColegioActive(id, activo);
  } catch (error) {
    return failFromError(error);
  }

  revalidatePath(`/colegios/${id}`);
  revalidatePath("/colegios");
  return { ok: true, data: undefined };
}
