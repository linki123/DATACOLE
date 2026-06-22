"use server";

import { headers } from "next/headers";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import { getClientIp } from "@/lib/request-ip";
import { consume, RATE_RULES } from "@/modules/rate-limit/services/rate-limit-service";
import { changePasswordSchema } from "@/modules/usuarios/schemas/user-schema";
import { changeOwnPassword } from "@/modules/usuarios/services/user-service";
import type { ActionResult } from "@/types";

export async function changePasswordAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = changePasswordSchema.safeParse({
    currentPassword: String(formData.get("currentPassword") ?? ""),
    newPassword: String(formData.get("newPassword") ?? ""),
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Revisa los campos.", fieldErrors: zodFieldErrors(parsed.error.issues) },
    };
  }

  const limite = await consume(RATE_RULES.password, getClientIp(await headers()));
  if (!limite.allowed) {
    return { ok: false, error: { code: "RATE_LIMITED", message: `Demasiados intentos. Inténtalo de nuevo en ~${limite.retryAfterSeconds} s.` } };
  }

  try {
    await changeOwnPassword(parsed.data);
  } catch (error) {
    return failFromError(error);
  }

  return { ok: true, data: undefined };
}
