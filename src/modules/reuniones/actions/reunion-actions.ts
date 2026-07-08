"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import { realizarReunionSchema, reunionCreateSchema, reunionUpdateSchema } from "@/modules/reuniones/schemas/reunion-schema";
import {
  actualizarReunion,
  agregarParticipanteContacto,
  agregarParticipanteUsuario,
  cancelarReunion,
  confirmarReunion,
  crearReunion,
  quitarParticipanteContacto,
  quitarParticipanteUsuario,
  realizarReunion,
  reprogramarReunion,
} from "@/modules/reuniones/services/reunion-service";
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
function ok(reunionId: string): ActionResult {
  revalidatePath(`/reuniones/${reunionId}`);
  return { ok: true, data: undefined };
}

export async function crearReunionAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = reunionCreateSchema.safeParse({
    colegioId: str(fd, "colegioId"),
    modalidadId: str(fd, "modalidadId"),
    responsableUserId: optStr(fd, "responsableUserId"),
    fecha: str(fd, "fecha"),
    asunto: str(fd, "asunto"),
    descripcion: optStr(fd, "descripcion"),
    ubicacionEnlace: optStr(fd, "ubicacionEnlace"),
    proximaFecha: optStr(fd, "proximaFecha"),
  });
  if (!parsed.success) return invalid(parsed.error.issues);
  let id: string;
  try {
    const created = await crearReunion(parsed.data);
    id = created.id;
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath(`/colegios/${parsed.data.colegioId}`);
  redirect(`/reuniones/${id}`);
}

export async function actualizarReunionAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  const parsed = reunionUpdateSchema.safeParse({
    modalidadId: str(fd, "modalidadId"),
    responsableUserId: optStr(fd, "responsableUserId"),
    fecha: str(fd, "fecha"),
    asunto: str(fd, "asunto"),
    descripcion: optStr(fd, "descripcion"),
    ubicacionEnlace: optStr(fd, "ubicacionEnlace"),
    proximaFecha: optStr(fd, "proximaFecha"),
  });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await actualizarReunion(id, parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  return ok(id);
}

export async function realizarReunionAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  const parsed = realizarReunionSchema.safeParse({ resultado: str(fd, "resultado"), proximaFecha: optStr(fd, "proximaFecha") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await realizarReunion(id, parsed.data.resultado, parsed.data.proximaFecha);
  } catch (e) {
    return failFromError(e);
  }
  return ok(id);
}

export async function cancelarReunionAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  const motivo = str(fd, "motivo");
  if (!motivo) return { ok: false, error: { code: "VALIDATION", message: "Indica el motivo de la cancelación." } };
  try {
    await cancelarReunion(id, motivo);
  } catch (e) {
    return failFromError(e);
  }
  return ok(id);
}

export async function confirmarReunionAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  try {
    await confirmarReunion(id, optStr(fd, "observacion"));
  } catch (e) {
    return failFromError(e);
  }
  return ok(id);
}

export async function reprogramarReunionAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  const fechaNueva = str(fd, "fecha");
  const motivo = str(fd, "motivo");
  if (!fechaNueva) return { ok: false, error: { code: "VALIDATION", message: "Indica la nueva fecha." } };
  if (!motivo) return { ok: false, error: { code: "VALIDATION", message: "El motivo de la reprogramación es obligatorio." } };
  try {
    await reprogramarReunion(id, fechaNueva, motivo);
  } catch (e) {
    return failFromError(e);
  }
  return ok(id);
}

export async function agregarParticipanteUsuarioAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const reunionId = str(fd, "reunionId");
  try {
    await agregarParticipanteUsuario(reunionId, str(fd, "userId"));
  } catch (e) {
    return failFromError(e);
  }
  return ok(reunionId);
}

export async function agregarParticipanteContactoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const reunionId = str(fd, "reunionId");
  try {
    await agregarParticipanteContacto(reunionId, str(fd, "contactoId"));
  } catch (e) {
    return failFromError(e);
  }
  return ok(reunionId);
}

export async function quitarParticipanteUsuarioAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const reunionId = str(fd, "reunionId");
  try {
    await quitarParticipanteUsuario(str(fd, "participanteId"));
  } catch (e) {
    return failFromError(e);
  }
  return ok(reunionId);
}

export async function quitarParticipanteContactoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const reunionId = str(fd, "reunionId");
  try {
    await quitarParticipanteContacto(str(fd, "participanteId"));
  } catch (e) {
    return failFromError(e);
  }
  return ok(reunionId);
}
