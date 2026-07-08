"use server";

import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import {
  agregarInduccionSchema,
  cambiarEstadoSchema,
  comentarioSchema,
  completadoSchema,
  planUpdateSchema,
  tareaSchema,
} from "@/modules/recuperacion/schemas/plan-schema";
import * as service from "@/modules/recuperacion/services/plan-service";
import { registrarEvidencia } from "@/modules/recuperacion/services/reporte-induccion-service";
import { evidenciaInduccionSchema } from "@/modules/recuperacion/schemas/evidencia-induccion-schema";
import type { ActionResult } from "@/types";

function str(fd: FormData, k: string): string {
  return String(fd.get(k) ?? "").trim();
}
function optStr(fd: FormData, k: string): string | undefined {
  const v = str(fd, k);
  return v === "" ? undefined : v;
}
function invalid(issues: Parameters<typeof zodFieldErrors>[0]): ActionResult {
  return { ok: false, error: { code: "VALIDATION", message: "Revisa los campos.", fieldErrors: zodFieldErrors(issues) } };
}
function okPlan(planId: string): ActionResult {
  revalidatePath(`/recuperacion/${planId}`);
  return { ok: true, data: undefined };
}

function readTarea(fd: FormData) {
  return tareaSchema.safeParse({
    titulo: str(fd, "titulo"),
    descripcion: optStr(fd, "descripcion"),
    peso: str(fd, "peso"),
  });
}

export async function actualizarPlanAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  const parsed = planUpdateSchema.safeParse({
    objetivo: optStr(fd, "objetivo"),
    fechaObjetivo: optStr(fd, "fechaObjetivo"),
    observaciones: optStr(fd, "observaciones"),
  });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.actualizarPlan(id, parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return okPlan(id);
}

export async function registrarEvidenciaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const planId = str(fd, "planId");
  const parsed = evidenciaInduccionSchema.safeParse({
    planInduccionId: str(fd, "planInduccionId"),
    comentario: str(fd, "comentario"),
    enlace: optStr(fd, "enlace"),
  });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await registrarEvidencia(parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return okPlan(planId);
}

export async function cambiarEstadoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  const parsed = cambiarEstadoSchema.safeParse({ estado: str(fd, "estado") });
  if (!parsed.success) return { ok: false, error: { code: "VALIDATION", message: "Estado inválido." } };
  try {
    await service.cambiarEstadoPlan(id, parsed.data.estado);
  } catch (e) {
    return failFromError(e);
  }
  return okPlan(id);
}

export async function agregarInduccionAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const planId = str(fd, "planId");
  const parsed = agregarInduccionSchema.safeParse({ planId, induccionId: str(fd, "induccionId") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.agregarInduccion(parsed.data.planId, parsed.data.induccionId);
  } catch (e) {
    return failFromError(e);
  }
  return okPlan(planId);
}

export async function quitarInduccionAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const planId = str(fd, "planId");
  try {
    await service.quitarInduccion(str(fd, "planInduccionId"));
  } catch (e) {
    return failFromError(e);
  }
  return okPlan(planId);
}

export async function crearTareaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const planId = str(fd, "planId");
  const parsed = readTarea(fd);
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.crearTarea(str(fd, "planInduccionId"), parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return okPlan(planId);
}

export async function actualizarTareaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const planId = str(fd, "planId");
  const parsed = readTarea(fd);
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.actualizarTarea(str(fd, "tareaId"), parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return okPlan(planId);
}

/** Marca/desmarca un criterio (checklist). El autor se toma de la sesión en el servicio. */
export async function cambiarCompletadoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const planId = str(fd, "planId");
  const raw = str(fd, "completado");
  const parsed = completadoSchema.safeParse({ completado: raw === "true" || raw === "on" });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.cambiarCompletado(str(fd, "tareaId"), parsed.data.completado);
  } catch (e) {
    return failFromError(e);
  }
  return okPlan(planId);
}

/** Edita el comentario de un criterio (no borra el comentario al desmarcar). */
export async function cambiarComentarioAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const planId = str(fd, "planId");
  const parsed = comentarioSchema.safeParse({ comentario: optStr(fd, "comentario") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.cambiarComentario(str(fd, "tareaId"), parsed.data.comentario);
  } catch (e) {
    return failFromError(e);
  }
  return okPlan(planId);
}

export async function quitarTareaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const planId = str(fd, "planId");
  try {
    await service.quitarTarea(str(fd, "tareaId"));
  } catch (e) {
    return failFromError(e);
  }
  return okPlan(planId);
}
