"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { failFromError } from "@/lib/action-helpers";
import { softDeleteUser } from "@/modules/usuarios/services/user-service";
import type { ActionResult } from "@/types";

export async function softDeleteUserAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");

  try {
    await softDeleteUser(id);
  } catch (error) {
    return failFromError(error);
  }

  revalidatePath("/usuarios");
  redirect("/usuarios");
}
