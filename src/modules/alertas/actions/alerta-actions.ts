"use server";

import { revalidatePath } from "next/cache";
import { failFromError } from "@/lib/action-helpers";
import { descartarAlerta, marcarLeida, marcarTodasLeidas } from "@/modules/alertas/services/alerta-service";
import type { ActionResult } from "@/types";

function ok(): ActionResult {
  revalidatePath("/alertas");
  // El contador de no leídas vive en el layout; se revalida para reflejar el cambio.
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function marcarLeidaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  try {
    await marcarLeida(String(fd.get("alertaId") ?? ""));
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function descartarAlertaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  try {
    await descartarAlerta(String(fd.get("alertaId") ?? ""));
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- la acción no usa estado previo ni formData
export async function marcarTodasLeidasAction(_p: ActionResult | undefined, _fd: FormData): Promise<ActionResult> {
  try {
    await marcarTodasLeidas();
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}
