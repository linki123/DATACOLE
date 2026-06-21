"use server";

import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import {
  calificacionCreateSchema,
  calificacionUpdateSchema,
  criterioCreateSchema,
  criterioUpdateSchema,
  moduloCreateSchema,
  moduloUpdateSchema,
  rangoBulkSchema,
  rangoCreateSchema,
} from "@/modules/configuracion/schemas/diagnostico-config-schema";
import * as service from "@/modules/configuracion/services/diagnostico-config-service";
import type { ActionResult } from "@/types";

const PATH = "/configuracion/diagnostico";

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

// ---------- Calificaciones ----------
export async function createCalificacionAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = calificacionCreateSchema.safeParse({
    code: str(fd, "code"),
    etiqueta: str(fd, "etiqueta"),
    valor: str(fd, "valor"),
    orden: str(fd, "orden"),
    activo: checkbox(fd, "activo"),
  });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.createCalificacion(parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function updateCalificacionAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  const parsed = calificacionUpdateSchema.safeParse({
    etiqueta: str(fd, "etiqueta"),
    valor: str(fd, "valor"),
    orden: str(fd, "orden"),
    activo: checkbox(fd, "activo"),
  });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.updateCalificacion(id, parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function deleteCalificacionAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  try {
    await service.softDeleteCalificacion(str(fd, "id"));
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

// ---------- Módulos ----------
export async function createModuloAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = moduloCreateSchema.safeParse({
    code: str(fd, "code"),
    nombre: str(fd, "nombre"),
    descripcion: optStr(fd, "descripcion"),
    orden: str(fd, "orden"),
    activo: checkbox(fd, "activo"),
  });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.createModulo(parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function updateModuloAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  const parsed = moduloUpdateSchema.safeParse({
    nombre: str(fd, "nombre"),
    descripcion: optStr(fd, "descripcion"),
    orden: str(fd, "orden"),
    activo: checkbox(fd, "activo"),
  });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.updateModulo(id, parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function deleteModuloAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  try {
    await service.softDeleteModulo(str(fd, "id"));
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

// ---------- Criterios ----------
export async function createCriterioAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = criterioCreateSchema.safeParse({
    code: str(fd, "code"),
    moduloId: str(fd, "moduloId"),
    nombre: str(fd, "nombre"),
    descripcion: optStr(fd, "descripcion"),
    peso: str(fd, "peso"),
    orden: str(fd, "orden"),
    activo: checkbox(fd, "activo"),
  });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.createCriterio(parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function updateCriterioAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  const parsed = criterioUpdateSchema.safeParse({
    moduloId: str(fd, "moduloId"),
    nombre: str(fd, "nombre"),
    descripcion: optStr(fd, "descripcion"),
    peso: str(fd, "peso"),
    orden: str(fd, "orden"),
    activo: checkbox(fd, "activo"),
  });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.updateCriterio(id, parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function deleteCriterioAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  try {
    await service.softDeleteCriterio(str(fd, "id"));
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

// ---------- Rangos de salud ----------
export async function createRangoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = rangoCreateSchema.safeParse({
    code: str(fd, "code"),
    nombre: str(fd, "nombre"),
    min: str(fd, "min"),
    max: str(fd, "max"),
    orden: str(fd, "orden"),
  });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.createRango(parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function saveRangosAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const ids = str(fd, "ids").split(",").filter(Boolean);
  const rangos = ids.map((id) => ({
    id,
    nombre: str(fd, `rango-${id}-nombre`),
    min: str(fd, `rango-${id}-min`),
    max: str(fd, `rango-${id}-max`),
    orden: str(fd, `rango-${id}-orden`),
    activo: checkbox(fd, `rango-${id}-activo`),
  }));
  const parsed = rangoBulkSchema.safeParse({ rangos });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.saveRangosBulk(parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function deleteRangoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  try {
    await service.softDeleteRango(str(fd, "id"));
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}
