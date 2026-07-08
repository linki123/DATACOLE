"use server";

import { revalidatePath } from "next/cache";
import { failFromError } from "@/lib/action-helpers";
import { configurarUmbralDiario } from "@/modules/cumplimiento/services/cumplimiento-service";
import type { ActionResult } from "@/types";

export async function configurarUmbralAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const umbral = Number(fd.get("umbralDiario"));
  if (!Number.isFinite(umbral)) return { ok: false, error: { code: "VALIDATION", message: "Indica un número válido." } };
  try {
    await configurarUmbralDiario(Math.trunc(umbral));
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath("/configuracion/cumplimiento");
  revalidatePath("/mi-jornada");
  return { ok: true, data: undefined };
}
