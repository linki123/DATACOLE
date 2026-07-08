"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import { crearDiagnosticoSchema, respuestasSchema } from "@/modules/diagnosticos/schemas/diagnostico-schema";
import { crearBorrador, finalizar, guardarRespuestas } from "@/modules/diagnosticos/services/diagnostico-service";
import { registrarRevision } from "@/modules/diagnosticos/services/revision-service";
import type { ActionResult } from "@/types";

/** Estado del flujo "Finalizar revisión" (con prompt de confirmación sin cambios). */
export type RevisionActionState =
  | { ok: true; tipo: "SIN_CAMBIOS" | "CON_CAMBIOS"; colegioId: string; message: string }
  | { ok: false; requiereConfirmacion: true; colegioId: string; message: string }
  | { ok: false; requiereConfirmacion?: false; message: string };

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

/**
 * Finaliza la REVISIÓN del colegio (acción explícita). Detecta cambios contra la base:
 *  - sin cambios → pide confirmación y, al confirmar, registra la revisión SIN_CAMBIOS
 *    (sin crear copia del diagnóstico, conservando el último finalizado);
 *  - con cambios → finaliza el nuevo diagnóstico y registra la revisión CON_CAMBIOS.
 * En ambos casos el colegio cuenta (una vez) para la meta diaria de revisiones.
 */
export async function finalizarRevisionAction(_p: RevisionActionState | undefined, fd: FormData): Promise<RevisionActionState> {
  const id = String(fd.get("id") ?? "");
  const confirmarSinCambios = String(fd.get("confirmarSinCambios") ?? "") === "true";
  // Destino estable tras el éxito: una revisión SIN_CAMBIOS borra (soft-delete) el
  // borrador, por lo que NO se puede quedar en `/diagnosticos/[id]` (daría 404). Se
  // redirige a la entrada del colegio con el contador del día en query params.
  let destino: string | null = null;
  try {
    const r = await registrarRevision(id, { confirmarSinCambios });
    if (r.tipo === "REQUIERE_CONFIRMACION_SIN_CAMBIOS") {
      return { ok: false, requiereConfirmacion: true, colegioId: r.colegioId, message: "Revisaste todos los criterios y no encontraste cambios. ¿Registrar la revisión sin cambios?" };
    }
    // Invalida todas las vistas que muestran el contador de revisiones.
    for (const p of ["/diagnosticos", "/diagnosticos/historial", `/colegios/${r.colegioId}`, "/mi-jornada", "/metas", "/dashboard", "/agenda"]) {
      revalidatePath(p);
    }
    const sp = new URLSearchParams({
      rev: r.tipo === "SIN_CAMBIOS" ? "sincambios" : "concambios",
      n: String(r.colegiosRevisadosHoy),
      obj: r.objetivo != null ? String(r.objetivo) : "",
      dup: r.yaContabilizadoAntes ? "1" : "0",
    });
    destino = `/diagnosticos/colegio/${r.colegioId}?${sp.toString()}`;
  } catch (e) {
    const fail = failFromError(e);
    return { ok: false, message: fail.ok === false ? fail.error.message : "No se pudo registrar la revisión." };
  }
  // redirect() lanza NEXT_REDIRECT: debe ir FUERA del try/catch para no capturarlo.
  redirect(destino);
}
