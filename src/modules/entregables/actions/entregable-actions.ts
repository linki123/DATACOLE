"use server";

import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import { entregableSchema } from "@/modules/entregables/schemas/entregable-schema";
import { actualizarEntregable, crearEntregable, eliminarEntregable } from "@/modules/entregables/services/entregable-service";
import type { ActionResult } from "@/types";

function str(fd: FormData, k: string): string {
  return String(fd.get(k) ?? "").trim();
}
function opt(fd: FormData, k: string): string | undefined {
  const v = str(fd, k);
  return v === "" ? undefined : v;
}
function leer(fd: FormData) {
  return {
    tipo: str(fd, "tipo"),
    titulo: str(fd, "titulo"),
    descripcion: opt(fd, "descripcion"),
    moduloId: opt(fd, "moduloId"),
    colegioId: opt(fd, "colegioId"),
    url: opt(fd, "url"),
    evidenciaUrl: opt(fd, "evidenciaUrl"),
    estado: str(fd, "estado") || "PUBLICADO",
  };
}
function invalid(issues: Parameters<typeof zodFieldErrors>[0]): ActionResult {
  return { ok: false, error: { code: "VALIDATION", message: "Revisa los campos.", fieldErrors: zodFieldErrors(issues) } };
}

export async function crearEntregableAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = entregableSchema.safeParse(leer(fd));
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await crearEntregable(parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath("/entregables");
  return { ok: true, data: undefined };
}

export async function actualizarEntregableAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = entregableSchema.safeParse(leer(fd));
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await actualizarEntregable(str(fd, "id"), parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath("/entregables");
  return { ok: true, data: undefined };
}

export async function eliminarEntregableAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  try {
    await eliminarEntregable(str(fd, "id"));
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath("/entregables");
  return { ok: true, data: undefined };
}
