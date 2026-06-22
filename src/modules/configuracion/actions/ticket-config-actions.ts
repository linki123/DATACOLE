"use server";

import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import {
  categoriaCreateSchema,
  categoriaUpdateSchema,
  prioridadCreateSchema,
  prioridadUpdateSchema,
  slaCreateSchema,
  slaUpdateSchema,
} from "@/modules/configuracion/schemas/ticket-config-schema";
import * as service from "@/modules/configuracion/services/ticket-config-service";
import type { ActionResult } from "@/types";

const PATH = "/configuracion/tickets";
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

// Categorías
export async function createCategoriaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = categoriaCreateSchema.safeParse({ code: str(fd, "code"), nombre: str(fd, "nombre"), orden: str(fd, "orden"), activo: checkbox(fd, "activo") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try { await service.createCategoria(parsed.data); } catch (e) { return failFromError(e); }
  return ok();
}
export async function updateCategoriaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = categoriaUpdateSchema.safeParse({ nombre: str(fd, "nombre"), orden: str(fd, "orden"), activo: checkbox(fd, "activo") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try { await service.updateCategoria(str(fd, "id"), parsed.data); } catch (e) { return failFromError(e); }
  return ok();
}
export async function deleteCategoriaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  try { await service.softDeleteCategoria(str(fd, "id")); } catch (e) { return failFromError(e); }
  return ok();
}

// Prioridades
export async function createPrioridadAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = prioridadCreateSchema.safeParse({ code: str(fd, "code"), nombre: str(fd, "nombre"), nivel: str(fd, "nivel"), orden: str(fd, "orden"), activo: checkbox(fd, "activo") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try { await service.createPrioridad(parsed.data); } catch (e) { return failFromError(e); }
  return ok();
}
export async function updatePrioridadAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = prioridadUpdateSchema.safeParse({ nombre: str(fd, "nombre"), nivel: str(fd, "nivel"), orden: str(fd, "orden"), activo: checkbox(fd, "activo") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try { await service.updatePrioridad(str(fd, "id"), parsed.data); } catch (e) { return failFromError(e); }
  return ok();
}
export async function deletePrioridadAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  try { await service.softDeletePrioridad(str(fd, "id")); } catch (e) { return failFromError(e); }
  return ok();
}

// Políticas SLA
function parseSla(fd: FormData) {
  return {
    code: str(fd, "code"),
    nombre: str(fd, "nombre"),
    categoriaId: optStr(fd, "categoriaId"),
    prioridadId: optStr(fd, "prioridadId"),
    primeraRespuestaHoras: optStr(fd, "primeraRespuestaHoras"),
    resolucionHoras: str(fd, "resolucionHoras"),
    proximoAVencerHoras: str(fd, "proximoAVencerHoras"),
    orden: str(fd, "orden"),
    activo: checkbox(fd, "activo"),
  };
}
export async function createSlaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = slaCreateSchema.safeParse(parseSla(fd));
  if (!parsed.success) return invalid(parsed.error.issues);
  try { await service.createSlaPolicy(parsed.data); } catch (e) { return failFromError(e); }
  return ok();
}
export async function updateSlaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const raw = parseSla(fd);
  const parsed = slaUpdateSchema.safeParse({ ...raw, code: undefined });
  if (!parsed.success) return invalid(parsed.error.issues);
  try { await service.updateSlaPolicy(str(fd, "id"), parsed.data); } catch (e) { return failFromError(e); }
  return ok();
}
export async function deleteSlaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  try { await service.softDeleteSlaPolicy(str(fd, "id")); } catch (e) { return failFromError(e); }
  return ok();
}
