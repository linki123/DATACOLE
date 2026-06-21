"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import { createUserSchema } from "@/modules/usuarios/schemas/user-schema";
import { createUser } from "@/modules/usuarios/services/user-service";
import type { ActionResult } from "@/types";

export async function createUserAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const emailRaw = String(formData.get("email") ?? "").trim();
  const parsed = createUserSchema.safeParse({
    username: String(formData.get("username") ?? ""),
    name: String(formData.get("name") ?? ""),
    email: emailRaw === "" ? undefined : emailRaw,
    roleCode: String(formData.get("roleCode") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Revisa los campos.", fieldErrors: zodFieldErrors(parsed.error.issues) },
    };
  }

  try {
    await createUser(parsed.data);
  } catch (error) {
    return failFromError(error);
  }

  revalidatePath("/usuarios");
  redirect("/usuarios");
}
