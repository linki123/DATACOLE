"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import {
  agregarInduccionSchema,
  avanceSchema,
  cambiarEstadoSchema,
  crearPlanSchema,
  planUpdateSchema,
  tareaSchema,
} from "@/modules/recuperacion/schemas/plan-schema";
import * as service from "@/modules/recuperacion/services/plan-service";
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
    estadoTareaId: optStr(fd, "estadoTareaId"),
    responsableUserId: optStr(fd, "responsableUserId"),
    acuerdos: optStr(fd, "acuerdos"),
    proximaAccion: optStr(fd, "proximaAccion"),
    proximaFecha: optStr(fd, "proximaFecha"),
    observaciones: optStr(fd, "observaciones"),
  });
}

export async function crearPlanAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = crearPlanSchema.safeParse({ diagnosticoId: str(fd, "diagnosticoId") });
  if (!parsed.success) return { ok: false, error: { code: "VALIDATION", message: "Datos inválidos." } };
  let id: string;
  try {
    const created = await service.crearPlan(parsed.data);
    id = created.id;
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath(`/diagnosticos/${parsed.data.diagnosticoId}`);
  redirect(`/recuperacion/${id}`);
}

export async function actualizarPlanAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  const parsed = planUpdateSchema.safeParse({
    responsableUserId: optStr(fd, "responsableUserId"),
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

export async function cambiarAvanceAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const planId = str(fd, "planId");
  const parsed = avanceSchema.safeParse({ avance: str(fd, "avance") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.cambiarAvance(str(fd, "tareaId"), parsed.data.avance);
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
