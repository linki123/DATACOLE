"use server";

import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import {
  estadoTareaCreateSchema,
  estadoTareaUpdateSchema,
  induccionCreateSchema,
  induccionUpdateSchema,
  tareaInduccionCreateSchema,
  tareaInduccionUpdateSchema,
} from "@/modules/configuracion/schemas/recuperacion-config-schema";
import * as service from "@/modules/configuracion/services/recuperacion-config-service";
import type { ActionResult } from "@/types";

const PATH = "/configuracion/recuperacion";

function str(fd: FormData, k: string): string {
  return String(fd.get(k) ?? "").trim();
}
function optStr(fd: FormData, k: string): string | undefined {
  const v = str(fd, k);
  return v === "" ? undefined : v;
}
function checkbox(fd: FormData, k: string): boolean {
  const v = fd.get(k);
  return v === "on" || v === "true";
}
function invalid(issues: Parameters<typeof zodFieldErrors>[0]): ActionResult {
  return { ok: false, error: { code: "VALIDATION", message: "Revisa los campos.", fieldErrors: zodFieldErrors(issues) } };
}
function ok(): ActionResult {
  revalidatePath(PATH);
  return { ok: true, data: undefined };
}

// ---- Inducciones ----
export async function createInduccionAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = induccionCreateSchema.safeParse({ code: str(fd, "code"), nombre: str(fd, "nombre"), descripcion: optStr(fd, "descripcion"), orden: str(fd, "orden"), activo: checkbox(fd, "activo") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.createInduccion(parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function updateInduccionAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = induccionUpdateSchema.safeParse({ nombre: str(fd, "nombre"), descripcion: optStr(fd, "descripcion"), orden: str(fd, "orden"), activo: checkbox(fd, "activo") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.updateInduccion(str(fd, "id"), parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function deleteInduccionAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  try {
    await service.softDeleteInduccion(str(fd, "id"));
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

// ---- Tareas plantilla ----
export async function createTareaInduccionAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = tareaInduccionCreateSchema.safeParse({ induccionId: str(fd, "induccionId"), titulo: str(fd, "titulo"), descripcion: optStr(fd, "descripcion"), peso: str(fd, "peso"), orden: str(fd, "orden") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.createTareaInduccion(parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function updateTareaInduccionAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = tareaInduccionUpdateSchema.safeParse({ titulo: str(fd, "titulo"), descripcion: optStr(fd, "descripcion"), peso: str(fd, "peso"), orden: str(fd, "orden") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.updateTareaInduccion(str(fd, "id"), parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function deleteTareaInduccionAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  try {
    await service.softDeleteTareaInduccion(str(fd, "id"));
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

// ---- Estados de tarea ----
export async function createEstadoTareaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = estadoTareaCreateSchema.safeParse({ code: str(fd, "code"), nombre: str(fd, "nombre"), orden: str(fd, "orden"), activo: checkbox(fd, "activo") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.createEstadoTarea(parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function updateEstadoTareaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = estadoTareaUpdateSchema.safeParse({ nombre: str(fd, "nombre"), orden: str(fd, "orden"), activo: checkbox(fd, "activo") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.updateEstadoTarea(str(fd, "id"), parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function deleteEstadoTareaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  try {
    await service.softDeleteEstadoTarea(str(fd, "id"));
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}
