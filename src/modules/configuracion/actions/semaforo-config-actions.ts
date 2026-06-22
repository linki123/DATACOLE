"use server";

import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import { semaforoConfigSchema } from "@/modules/configuracion/schemas/semaforo-config-schema";
import { updateSemaforoConfig } from "@/modules/configuracion/services/semaforo-config-service";
import type { ActionResult } from "@/types";

export async function updateSemaforoConfigAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = semaforoConfigSchema.safeParse({ umbralProximoPorcentaje: formData.get("umbralProximoPorcentaje") });
  if (!parsed.success) {
    return { ok: false, error: { code: "VALIDATION", message: "Revisa los campos.", fieldErrors: zodFieldErrors(parsed.error.issues) } };
  }
  try {
    await updateSemaforoConfig(parsed.data);
  } catch (error) {
    return failFromError(error);
  }
  revalidatePath("/configuracion/asesores");
  revalidatePath("/asesores");
  return { ok: true, data: undefined };
}
