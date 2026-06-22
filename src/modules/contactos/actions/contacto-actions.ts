"use server";

import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import { contactoSchema } from "@/modules/contactos/schemas/contacto-schema";
import { actualizarContacto, crearContacto, eliminarContacto } from "@/modules/contactos/services/contacto-service";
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
function parse(fd: FormData) {
  return contactoSchema.safeParse({
    nombres: str(fd, "nombres"),
    apellidos: str(fd, "apellidos"),
    cargo: optStr(fd, "cargo"),
    telefono: optStr(fd, "telefono"),
    email: optStr(fd, "email"),
    tipoContactoId: optStr(fd, "tipoContactoId"),
    esPrincipal: checkbox(fd, "esPrincipal"),
    observaciones: optStr(fd, "observaciones"),
    activo: checkbox(fd, "activo"),
  });
}

export async function crearContactoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const colegioId = str(fd, "colegioId");
  const parsed = parse(fd);
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await crearContacto(colegioId, parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath(`/colegios/${colegioId}`);
  return { ok: true, data: undefined };
}

export async function actualizarContactoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const colegioId = str(fd, "colegioId");
  const parsed = parse(fd);
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await actualizarContacto(str(fd, "id"), parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath(`/colegios/${colegioId}`);
  return { ok: true, data: undefined };
}

export async function eliminarContactoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const colegioId = str(fd, "colegioId");
  try {
    await eliminarContacto(str(fd, "id"));
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath(`/colegios/${colegioId}`);
  return { ok: true, data: undefined };
}
