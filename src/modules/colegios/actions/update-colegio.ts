"use server";

import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import { colegioSchema } from "@/modules/colegios/schemas/colegio-schema";
import { updateColegio } from "@/modules/colegios/services/colegio-service";
import type { ActionResult } from "@/types";

function opt(formData: FormData, key: string): string | undefined {
  const value = String(formData.get(key) ?? "").trim();
  return value === "" ? undefined : value;
}

export async function updateColegioAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const id = String(formData.get("id") ?? "");
  const parsed = colegioSchema.safeParse({
    codigo: opt(formData, "codigo"),
    nombre: String(formData.get("nombre") ?? ""),
    urlInstancia: opt(formData, "urlInstancia"),
    estadoId: opt(formData, "estadoId"),
    contactoPrincipal: opt(formData, "contactoPrincipal"),
    telefono: opt(formData, "telefono"),
    email: opt(formData, "email"),
    ciudad: opt(formData, "ciudad"),
    distrito: opt(formData, "distrito"),
    observaciones: opt(formData, "observaciones"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Revisa los campos.", fieldErrors: zodFieldErrors(parsed.error.issues) },
    };
  }

  try {
    await updateColegio(id, parsed.data);
  } catch (error) {
    return failFromError(error);
  }

  revalidatePath(`/colegios/${id}`);
  revalidatePath("/colegios");
  return { ok: true, data: undefined };
}
