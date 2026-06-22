"use server";

import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import { createEstadoColegioSchema, updateEstadoColegioSchema } from "@/modules/configuracion/schemas/estado-colegio-schema";
import { createEstadoColegio, eliminarEstadoColegio, updateEstadoColegio } from "@/modules/configuracion/services/estado-colegio-service";
import type { ActionResult } from "@/types";

function revalidate(): void {
  revalidatePath("/configuracion/colegios");
  revalidatePath("/colegios");
}

export async function createEstadoColegioAction(_prev: ActionResult | undefined, formData: FormData): Promise<ActionResult> {
  const parsed = createEstadoColegioSchema.safeParse({
    code: String(formData.get("code") ?? ""),
    nombre: String(formData.get("nombre") ?? ""),
    descripcion: String(formData.get("descripcion") ?? ""),
    orden: formData.get("orden"),
  });
  if (!parsed.success) {
    return { ok: false, error: { code: "VALIDATION", message: "Revisa los campos.", fieldErrors: zodFieldErrors(parsed.error.issues) } };
  }
  try {
    await createEstadoColegio(parsed.data);
  } catch (error) {
    return failFromError(error);
  }
  revalidate();
  return { ok: true, data: undefined };
}

export async function updateEstadoColegioAction(_prev: ActionResult | undefined, formData: FormData): Promise<ActionResult> {
  const parsed = updateEstadoColegioSchema.safeParse({
    id: String(formData.get("id") ?? ""),
    nombre: String(formData.get("nombre") ?? ""),
    descripcion: String(formData.get("descripcion") ?? ""),
    orden: formData.get("orden"),
    activo: formData.get("activo") === "on" || formData.get("activo") === "true",
  });
  if (!parsed.success) {
    return { ok: false, error: { code: "VALIDATION", message: "Revisa los campos.", fieldErrors: zodFieldErrors(parsed.error.issues) } };
  }
  try {
    await updateEstadoColegio(parsed.data);
  } catch (error) {
    return failFromError(error);
  }
  revalidate();
  return { ok: true, data: undefined };
}

export async function eliminarEstadoColegioAction(_prev: ActionResult | undefined, formData: FormData): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  try {
    await eliminarEstadoColegio(id);
  } catch (error) {
    return failFromError(error);
  }
  revalidate();
  return { ok: true, data: undefined };
}
