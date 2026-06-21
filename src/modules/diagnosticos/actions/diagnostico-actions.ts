"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import { crearDiagnosticoSchema, respuestasSchema } from "@/modules/diagnosticos/schemas/diagnostico-schema";
import { crearBorrador, finalizar, guardarRespuestas } from "@/modules/diagnosticos/services/diagnostico-service";
import type { ActionResult } from "@/types";

function collectRespuestas(fd: FormData): { criterioCode: string; calificacionCode: string }[] {
  const out: { criterioCode: string; calificacionCode: string }[] = [];
  for (const [key, value] of fd.entries()) {
    if (key.startsWith("crit-")) {
      const criterioCode = key.slice("crit-".length);
      const calificacionCode = String(value ?? "").trim();
      if (calificacionCode) out.push({ criterioCode, calificacionCode });
    }
  }
  return out;
}

/** Inicia un borrador para un colegio y navega a su página de ejecución. */
export async function crearBorradorAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = crearDiagnosticoSchema.safeParse({ colegioId: String(fd.get("colegioId") ?? "") });
  if (!parsed.success) {
    return { ok: false, error: { code: "VALIDATION", message: "Datos inválidos." } };
  }
  let id: string;
  try {
    const created = await crearBorrador(parsed.data);
    id = created.id;
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath(`/colegios/${parsed.data.colegioId}`);
  redirect(`/diagnosticos/${id}`);
}

export async function guardarRespuestasAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = String(fd.get("id") ?? "");
  const parsed = respuestasSchema.safeParse({ respuestas: collectRespuestas(fd) });
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Selecciona al menos una calificación.", fieldErrors: zodFieldErrors(parsed.error.issues) },
    };
  }
  try {
    await guardarRespuestas(id, parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath(`/diagnosticos/${id}`);
  return { ok: true, data: undefined };
}

/** Persiste las respuestas enviadas y finaliza (cálculo y nivel en servidor). */
export async function finalizarAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = String(fd.get("id") ?? "");
  const respuestas = collectRespuestas(fd);
  try {
    if (respuestas.length > 0) {
      await guardarRespuestas(id, { respuestas });
    }
    await finalizar(id);
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath(`/diagnosticos/${id}`);
  return { ok: true, data: undefined };
}
