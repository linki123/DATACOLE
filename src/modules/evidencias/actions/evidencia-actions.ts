"use server";

import { revalidatePath } from "next/cache";
import { failFromError } from "@/lib/action-helpers";
import { eliminarEvidencia } from "@/modules/evidencias/services/evidencia-service";
import type { ActionResult } from "@/types";

export async function eliminarEvidenciaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = String(fd.get("id") ?? "");
  const planId = String(fd.get("planId") ?? "");
  try {
    await eliminarEvidencia(id);
  } catch (e) {
    return failFromError(e);
  }
  if (planId) revalidatePath(`/recuperacion/${planId}`);
  return { ok: true, data: undefined };
}
