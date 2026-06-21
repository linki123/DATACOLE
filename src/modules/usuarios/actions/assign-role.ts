"use server";

import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import { assignRoleSchema } from "@/modules/usuarios/schemas/user-schema";
import { assignRole } from "@/modules/usuarios/services/user-service";
import type { ActionResult } from "@/types";

export async function assignRoleAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  const parsed = assignRoleSchema.safeParse({ roleCode: String(formData.get("roleCode") ?? "") });
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Revisa los campos.", fieldErrors: zodFieldErrors(parsed.error.issues) },
    };
  }

  try {
    await assignRole(id, parsed.data.roleCode);
  } catch (error) {
    return failFromError(error);
  }

  revalidatePath(`/usuarios/${id}`);
  revalidatePath("/usuarios");
  return { ok: true, data: undefined };
}
