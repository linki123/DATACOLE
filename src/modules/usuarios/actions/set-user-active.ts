"use server";

import { revalidatePath } from "next/cache";
import { failFromError } from "@/lib/action-helpers";
import { setUserActive } from "@/modules/usuarios/services/user-service";
import type { ActionResult } from "@/types";

export async function setUserActiveAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  const isActive = String(formData.get("active") ?? "") === "true";

  try {
    await setUserActive(id, isActive);
  } catch (error) {
    return failFromError(error);
  }

  revalidatePath(`/usuarios/${id}`);
  revalidatePath("/usuarios");
  return { ok: true, data: undefined };
}
