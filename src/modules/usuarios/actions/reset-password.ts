"use server";

import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import { resetPasswordSchema } from "@/modules/usuarios/schemas/user-schema";
import { resetPassword } from "@/modules/usuarios/services/user-service";
import type { ActionResult } from "@/types";

export async function resetPasswordAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  const parsed = resetPasswordSchema.safeParse({ password: String(formData.get("password") ?? "") });
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Revisa los campos.", fieldErrors: zodFieldErrors(parsed.error.issues) },
    };
  }

  try {
    await resetPassword(id, parsed.data);
  } catch (error) {
    return failFromError(error);
  }

  return { ok: true, data: undefined };
}
