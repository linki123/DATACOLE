"use server";

import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import { updateUserSchema } from "@/modules/usuarios/schemas/user-schema";
import { updateUser } from "@/modules/usuarios/services/user-service";
import type { ActionResult } from "@/types";

export async function updateUserAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  const emailRaw = String(formData.get("email") ?? "").trim();
  const parsed = updateUserSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    email: emailRaw === "" ? undefined : emailRaw,
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Revisa los campos.", fieldErrors: zodFieldErrors(parsed.error.issues) },
    };
  }

  try {
    await updateUser(id, parsed.data);
  } catch (error) {
    return failFromError(error);
  }

  revalidatePath(`/usuarios/${id}`);
  revalidatePath("/usuarios");
  return { ok: true, data: undefined };
}
