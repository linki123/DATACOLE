"use server";

import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import {
  actualizarActividadSchema,
  crearActividadSchema,
  estadoAsignacionSchema,
  reprogramarActividadSchema,
} from "@/modules/actividades/schemas/actividad-schema";
import {
  actualizarActividad,
  crearActividad,
  eliminarActividad,
  getInduccionesDeColegio,
  marcarEstadoActividad,
  reprogramarActividad,
} from "@/modules/actividades/services/actividad-service";
import type { ActionResult } from "@/types";

/** Carga las inducciones del colegio para el selector del formulario (drawer). */
export async function induccionesDeColegioAction(colegioId: string): Promise<ActionResult<{ id: string; nombre: string }[]>> {
  try {
    const data = await getInduccionesDeColegio(colegioId);
    return { ok: true, data };
  } catch (e) {
    return failFromError(e);
  }
}

function parseActividadForm(fd: FormData) {
  const num = fd.get("recordatorioMinutos");
  return {
    titulo: String(fd.get("titulo") ?? ""),
    descripcion: String(fd.get("descripcion") ?? "") || undefined,
    colegioId: String(fd.get("colegioId") ?? "") || undefined,
    prioridad: String(fd.get("prioridad") ?? "MEDIA"),
    ubicacionEnlace: String(fd.get("ubicacionEnlace") ?? "") || undefined,
    recordatorioMinutos: num !== null && String(num) !== "" ? String(num) : undefined,
    fechaProgramada: String(fd.get("fechaProgramada") ?? ""),
    fin: String(fd.get("fin") ?? "") || undefined,
    asignadosUserIds: fd.getAll("asignadosUserIds").map(String).filter(Boolean),
    asignarATodos: String(fd.get("asignarATodos") ?? "") === "1",
    planInduccionIds: fd.getAll("planInduccionIds").map(String).filter(Boolean),
  };
}

export async function crearActividadAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = crearActividadSchema.safeParse(parseActividadForm(fd));
  if (!parsed.success) {
    return { ok: false, error: { code: "VALIDATION", message: "Revisa los datos de la actividad.", fieldErrors: zodFieldErrors(parsed.error.issues) } };
  }
  try {
    await crearActividad(parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath("/agenda");
  revalidatePath("/mi-jornada");
  return { ok: true, data: undefined };
}

export async function actualizarActividadAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = String(fd.get("id") ?? "");
  const parsed = actualizarActividadSchema.safeParse(parseActividadForm(fd));
  if (!parsed.success) {
    return { ok: false, error: { code: "VALIDATION", message: "Revisa los datos de la actividad.", fieldErrors: zodFieldErrors(parsed.error.issues) } };
  }
  try {
    await actualizarActividad(id, parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath("/agenda");
  return { ok: true, data: undefined };
}

export async function reprogramarActividadAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = reprogramarActividadSchema.safeParse({ id: String(fd.get("id") ?? ""), fechaNueva: String(fd.get("fechaNueva") ?? "") });
  if (!parsed.success) return { ok: false, error: { code: "VALIDATION", message: "Fecha inválida." } };
  try {
    await reprogramarActividad(parsed.data.id, parsed.data.fechaNueva);
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath("/agenda");
  return { ok: true, data: undefined };
}

export async function eliminarActividadAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = String(fd.get("id") ?? "");
  try {
    await eliminarActividad(id);
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath("/agenda");
  revalidatePath("/mi-jornada");
  return { ok: true, data: undefined };
}

export async function marcarEstadoActividadAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = estadoAsignacionSchema.safeParse({ actividadId: String(fd.get("actividadId") ?? ""), estado: String(fd.get("estado") ?? "") });
  if (!parsed.success) return { ok: false, error: { code: "VALIDATION", message: "Estado inválido." } };
  try {
    await marcarEstadoActividad(parsed.data.actividadId, parsed.data.estado);
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath("/agenda");
  revalidatePath("/mi-jornada");
  return { ok: true, data: undefined };
}
