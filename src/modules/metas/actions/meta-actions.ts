"use server";

import { revalidatePath } from "next/cache";
import { failFromError, zodFieldErrors } from "@/lib/action-helpers";
import { metaSchema, metaUpdateSchema } from "@/modules/metas/schemas/meta-schema";
import { actualizarMeta, crearMeta, eliminarMeta } from "@/modules/metas/services/meta-config-service";
import { cerrarPeriodo } from "@/modules/metas/services/meta-cierre-service";
import type { MetaPeriodicidad } from "@/modules/metas/types";
import type { ActionResult } from "@/types";

function str(fd: FormData, k: string): string {
  return String(fd.get(k) ?? "").trim();
}
function opt(fd: FormData, k: string): string | undefined {
  const v = str(fd, k);
  return v === "" ? undefined : v;
}
function invalid(issues: Parameters<typeof zodFieldErrors>[0]): ActionResult {
  return { ok: false, error: { code: "VALIDATION", message: "Revisa los campos.", fieldErrors: zodFieldErrors(issues) } };
}

function leerComun(fd: FormData) {
  return {
    nombre: str(fd, "nombre"),
    descripcion: opt(fd, "descripcion"),
    periodicidad: str(fd, "periodicidad"),
    tipoMedicion: str(fd, "tipoMedicion"),
    unidad: opt(fd, "unidad"),
    valorMinimo: opt(fd, "valorMinimo"),
    valorObjetivo: opt(fd, "valorObjetivo"),
    valorMaximo: opt(fd, "valorMaximo"),
    alcance: str(fd, "alcance") || "ROL",
    rolCode: opt(fd, "rolCode"),
    orden: str(fd, "orden") || "0",
    activa: fd.get("activa") === "on" || fd.get("activa") === "true",
  };
}

export async function crearMetaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const parsed = metaSchema.safeParse({ code: str(fd, "code"), metricaCode: str(fd, "metricaCode"), ...leerComun(fd) });
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await crearMeta(parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath("/configuracion/metas");
  return { ok: true, data: undefined };
}

export async function actualizarMetaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = str(fd, "id");
  const parsed = metaUpdateSchema.safeParse(leerComun(fd));
  if (!parsed.success) return invalid(parsed.error.issues);
  try {
    await actualizarMeta(id, parsed.data);
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath("/configuracion/metas");
  return { ok: true, data: undefined };
}

export async function eliminarMetaAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  try {
    await eliminarMeta(str(fd, "id"));
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath("/configuracion/metas");
  return { ok: true, data: undefined };
}

export async function cerrarPeriodoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const periodicidad = str(fd, "periodicidad") as MetaPeriodicidad;
  const fechaStr = str(fd, "fecha");
  const fecha = fechaStr ? new Date(fechaStr) : new Date();
  if (Number.isNaN(fecha.getTime())) return { ok: false, error: { code: "VALIDATION", message: "Fecha inválida." } };
  try {
    await cerrarPeriodo(periodicidad, fecha);
  } catch (e) {
    return failFromError(e);
  }
  revalidatePath("/metas");
  return { ok: true, data: undefined };
}
