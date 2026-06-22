"use server";

import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import { acuerdoCreateSchema, acuerdoUpdateSchema, cambiarEstadoAcuerdoSchema } from "@/modules/acuerdos/schemas/acuerdo-schema";
import {
  actualizarAcuerdo,
  cambiarEstadoAcuerdo,
  crearAcuerdo,
  eliminarAcuerdo,
} from "@/modules/acuerdos/services/acuerdo-service";
import type { ActionResult } from "@/types";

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
function ok(reunionId: string): ActionResult {
  revalidatePath(`/reuniones/${reunionId}`);
  return { ok: true, data: undefined };
}

export async function crearAcuerdoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const reunionId = str(fd, "reunionId");
  const parsed = acuerdoCreateSchema.safeParse({
    reunionId,
    descripcion: str(fd, "descripcion"),
    responsableUserId: optStr(fd, "responsableUserId"),
    fechaLimite: optStr(fd, "fechaLimite"),
    requiereTicket: checkbox(fd, "requiereTicket"),
  });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await crearAcuerdo(reunionId, parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok(reunionId);
}

export async function actualizarAcuerdoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const reunionId = str(fd, "reunionId");
  const parsed = acuerdoUpdateSchema.safeParse({
    descripcion: str(fd, "descripcion"),
    responsableUserId: optStr(fd, "responsableUserId"),
    fechaLimite: optStr(fd, "fechaLimite"),
    requiereTicket: checkbox(fd, "requiereTicket"),
  });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await actualizarAcuerdo(str(fd, "id"), parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok(reunionId);
}

export async function cambiarEstadoAcuerdoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const reunionId = str(fd, "reunionId");
  const parsed = cambiarEstadoAcuerdoSchema.safeParse({ estado: str(fd, "estado") });
  if (!parsed.success) return { ok: false, error: { code: "VALIDATION", message: "Estado inválido." } };
  try {
    await cambiarEstadoAcuerdo(str(fd, "id"), parsed.data.estado);
  } catch (e) {
    return failFromError(e);
  }
  return ok(reunionId);
}

export async function eliminarAcuerdoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const reunionId = str(fd, "reunionId");
  try {
    await eliminarAcuerdo(str(fd, "id"));
  } catch (e) {
    return failFromError(e);
  }
  return ok(reunionId);
}
