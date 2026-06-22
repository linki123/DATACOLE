"use server";

import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import { reglaAlertaUpdateSchema } from "@/modules/configuracion/schemas/alerta-config-schema";
import { updateReglaAlerta } from "@/modules/configuracion/services/alerta-config-service";
import { TIPOS_ALERTA, type TipoAlerta } from "@/modules/alertas/tipos";
import type { ActionResult } from "@/types";

function str(fd: FormData, k: string): string {
  return String(fd.get(k) ?? "").trim();
}

export async function updateReglaAlertaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const tipo = str(fd, "tipo");
  if (!(TIPOS_ALERTA as string[]).includes(tipo)) {
    return { ok: false, error: { code: "VALIDATION", message: "Tipo de alerta inválido." } };
  }
  const anticipacion = str(fd, "anticipacionHoras");
  const parsed = reglaAlertaUpdateSchema.safeParse({
    activa: fd.get("activa") === "on" || fd.get("activa") === "true",
    anticipacionHoras: anticipacion === "" ? undefined : anticipacion,
    severidad: str(fd, "severidad"),
    orden: str(fd, "orden"),
  });
  if (!parsed.success) {
    return { ok: false, error: { code: "VALIDATION", message: "Revisa los campos.", fieldErrors: zodFieldErrors(parsed.error.issues) } };
  }
  try {
    await updateReglaAlerta(tipo as TipoAlerta, parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath("/configuracion/alertas");
  return { ok: true, data: undefined };
}
