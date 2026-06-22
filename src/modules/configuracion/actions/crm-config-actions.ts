"use server";

import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import {
  modalidadCreateSchema,
  modalidadUpdateSchema,
  tipoContactoCreateSchema,
  tipoContactoUpdateSchema,
} from "@/modules/configuracion/schemas/crm-config-schema";
import * as service from "@/modules/configuracion/services/crm-config-service";
import type { ActionResult } from "@/types";

const PATH = "/configuracion/crm";

function str(fd: FormData, k: string): string {
  return String(fd.get(k) ?? "").trim();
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

export async function createTipoContactoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = tipoContactoCreateSchema.safeParse({ code: str(fd, "code"), nombre: str(fd, "nombre"), orden: str(fd, "orden"), activo: checkbox(fd, "activo") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.createTipoContacto(parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function updateTipoContactoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = tipoContactoUpdateSchema.safeParse({ nombre: str(fd, "nombre"), orden: str(fd, "orden"), activo: checkbox(fd, "activo") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.updateTipoContacto(str(fd, "id"), parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function deleteTipoContactoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  try {
    await service.softDeleteTipoContacto(str(fd, "id"));
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function createModalidadAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = modalidadCreateSchema.safeParse({ code: str(fd, "code"), nombre: str(fd, "nombre"), requiereUbicacion: checkbox(fd, "requiereUbicacion"), orden: str(fd, "orden"), activo: checkbox(fd, "activo") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.createModalidad(parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function updateModalidadAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = modalidadUpdateSchema.safeParse({ nombre: str(fd, "nombre"), requiereUbicacion: checkbox(fd, "requiereUbicacion"), orden: str(fd, "orden"), activo: checkbox(fd, "activo") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.updateModalidad(str(fd, "id"), parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}

export async function deleteModalidadAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  try {
    await service.softDeleteModalidad(str(fd, "id"));
  } catch (e) {
    return failFromError(e);
  }
  return ok();
}
