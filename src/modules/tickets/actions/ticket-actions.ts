"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import {
  asignarSchema,
  cambiarCategoriaSchema,
  cambiarPrioridadSchema,
  comentarSchema,
  crearTicketSchema,
  reabrirSchema,
  resolverSchema,
} from "@/modules/tickets/schemas/ticket-schema";
import * as service from "@/modules/tickets/services/ticket-service";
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
function ok(id: string): ActionResult {
  revalidatePath(`/tickets/${id}`);
  revalidatePath("/tickets");
  return { ok: true, data: undefined };
}

export async function crearTicketAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = crearTicketSchema.safeParse({
    colegioId: str(fd, "colegioId"),
    asunto: str(fd, "asunto"),
    descripcion: optStr(fd, "descripcion"),
    categoriaId: str(fd, "categoriaId"),
    prioridadId: str(fd, "prioridadId"),
  });
  if (!parsed.success) return invalid(parsed.error.issues);
  let id: string;
  try {
    const created = await service.crearTicket(parsed.data);
    id = created.id;
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath("/tickets");
  redirect(`/tickets/${id}`);
}

export async function tomarTicketAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  try {
    await service.tomarTicket(id);
  } catch (e) {
    return failFromError(e);
  }
  return ok(id);
}

export async function asignarTicketAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  const parsed = asignarSchema.safeParse({ asignadoUserId: str(fd, "asignadoUserId") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.asignarTicket(id, parsed.data.asignadoUserId);
  } catch (e) {
    return failFromError(e);
  }
  return ok(id);
}

export async function retirarAsignacionAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  try {
    await service.retirarAsignacionTicket(id);
  } catch (e) {
    return failFromError(e);
  }
  return ok(id);
}

export async function iniciarTicketAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  try {
    await service.iniciarTicket(id);
  } catch (e) {
    return failFromError(e);
  }
  return ok(id);
}

export async function resolverTicketAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  const parsed = resolverSchema.safeParse({ nota: str(fd, "nota"), urlExterna: optStr(fd, "urlExterna") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.resolverTicket(id, parsed.data.nota, parsed.data.urlExterna);
  } catch (e) {
    return failFromError(e);
  }
  return ok(id);
}

export async function cerrarTicketAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  try {
    await service.cerrarTicket(id);
  } catch (e) {
    return failFromError(e);
  }
  return ok(id);
}

export async function reabrirTicketAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  const parsed = reabrirSchema.safeParse({ motivo: str(fd, "motivo") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.reabrirTicket(id, parsed.data.motivo);
  } catch (e) {
    return failFromError(e);
  }
  return ok(id);
}

export async function cancelarTicketAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  try {
    await service.cancelarTicket(id);
  } catch (e) {
    return failFromError(e);
  }
  return ok(id);
}

export async function comentarTicketAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  const parsed = comentarSchema.safeParse({ comentario: str(fd, "comentario") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.comentarTicket(id, parsed.data.comentario);
  } catch (e) {
    return failFromError(e);
  }
  return ok(id);
}

export async function cambiarPrioridadTicketAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  const parsed = cambiarPrioridadSchema.safeParse({ prioridadId: str(fd, "prioridadId") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.cambiarPrioridadTicket(id, parsed.data.prioridadId);
  } catch (e) {
    return failFromError(e);
  }
  return ok(id);
}

export async function cambiarCategoriaTicketAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  const parsed = cambiarCategoriaSchema.safeParse({ categoriaId: str(fd, "categoriaId") });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await service.cambiarCategoriaTicket(id, parsed.data.categoriaId);
  } catch (e) {
    return failFromError(e);
  }
  return ok(id);
}
