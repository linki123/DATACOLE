"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { failFromError } from "@/lib/action-helpers";
import { softDeleteColegio } from "@/modules/colegios/services/colegio-service";
import type { ActionResult } from "@/types";

export async function softDeleteColegioAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");

  try {
    await softDeleteColegio(id);
  } catch (error) {
    return failFromError(error);
  }

  revalidatePath("/colegios");
  redirect("/colegios");
}
