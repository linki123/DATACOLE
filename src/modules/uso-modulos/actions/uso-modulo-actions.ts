"use server";

import { revalidatePath } from "next/cache";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import type { ActionResult } from "@/types";
import { actualizarConfiguracionUso, aplicarImportacion, previewImportacion, registrarUso, type PreviewImport } from "@/modules/uso-modulos/services/uso-modulo-service";

function str(fd: FormData, k: string): string {
  return (fd.get(k) ?? "").toString().trim();
}
function optInt(fd: FormData, k: string): number | null {
  const v = str(fd, k);
  if (!v) return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 ? n : null;
}
function parsePeriodo(s: string): { anio: number; mes: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(s);
  if (!m) return null;
  const anio = Number(m[1]), mes = Number(m[2]);
  return mes >= 1 && mes <= 12 && anio >= 2000 && anio <= 2100 ? { anio, mes } : null;
}
function fail<T>(e: unknown): ActionResult<T> {
  if (e instanceof ValidationError) return { ok: false, error: { code: "VALIDATION", message: e.message } };
  if (e instanceof NotFoundError) return { ok: false, error: { code: "NOT_FOUND", message: e.message } };
  if (e instanceof ConflictError) return { ok: false, error: { code: "CONFLICT", message: e.message } };
  return { ok: false, error: { code: "INTERNAL", message: "No se pudo completar la operación." } };
}

async function archivoDeForm(fd: FormData): Promise<{ buffer: Buffer; extension: ".csv" | ".xlsx"; nombre: string } | null> {
  const file = fd.get("archivo");
  if (!(file instanceof File) || file.size === 0) return null;
  const nombre = file.name.replace(/[^\w.\- ]/g, "_");
  const lower = nombre.toLowerCase();
  const extension: ".csv" | ".xlsx" | null = lower.endsWith(".xlsx") ? ".xlsx" : lower.endsWith(".csv") ? ".csv" : null;
  if (!extension) return null;
  return { buffer: Buffer.from(await file.arrayBuffer()), extension, nombre };
}

export async function registrarUsoAction(_p: ActionResult<{ accion: string }> | undefined, fd: FormData): Promise<ActionResult<{ accion: string }>> {
  const periodo = parsePeriodo(str(fd, "periodo"));
  if (!periodo) return { ok: false, error: { code: "VALIDATION", message: "Periodo inválido (use YYYY-MM)." } };
  const cantidad = optInt(fd, "cantidadUso");
  if (cantidad === null) return { ok: false, error: { code: "VALIDATION", message: "La cantidad de uso debe ser un entero ≥ 0." } };
  try {
    const r = await registrarUso({
      colegioId: str(fd, "colegioId"), moduloId: str(fd, "moduloId"), anio: periodo.anio, mes: periodo.mes, cantidadUso: cantidad,
      porcentajeUso: str(fd, "porcentajeUso") ? Number(str(fd, "porcentajeUso")) : null, usuariosActivos: optInt(fd, "usuariosActivos"), totalUsuarios: optInt(fd, "totalUsuarios"),
      observacion: str(fd, "observacion") || null,
    });
    revalidatePath("/uso-modulos");
    return { ok: true, data: { accion: r.accion } };
  } catch (e) {
    return fail(e);
  }
}

export async function previewUsoAction(_p: ActionResult<PreviewImport> | undefined, fd: FormData): Promise<ActionResult<PreviewImport>> {
  const periodo = parsePeriodo(str(fd, "periodo"));
  if (!periodo) return { ok: false, error: { code: "VALIDATION", message: "Indica el periodo (YYYY-MM)." } };
  const archivo = await archivoDeForm(fd);
  if (!archivo) return { ok: false, error: { code: "VALIDATION", message: "Adjunta un archivo .xlsx o .csv válido." } };
  try {
    return { ok: true, data: await previewImportacion(archivo.buffer, archivo.extension, periodo) };
  } catch (e) {
    return fail(e);
  }
}

export async function actualizarConfigUsoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const num = (k: string) => Number(str(fd, k));
  try {
    await actualizarConfiguracionUso({
      umbralBajoUso: num("umbralBajoUso"), porcentajeMinAdopcion: num("porcentajeMinAdopcion"), variacionIncremento: num("variacionIncremento"),
      variacionReduccion: num("variacionReduccion"), maxBytes: num("maxBytes"), maxFilas: num("maxFilas"),
    });
    revalidatePath("/configuracion/uso-modulos");
    return { ok: true, data: undefined };
  } catch (e) {
    return fail(e);
  }
}

export async function importarUsoAction(_p: ActionResult<{ importacionId: string; estado: string; creados: number; actualizados: number; invalidas: number }> | undefined, fd: FormData): Promise<ActionResult<{ importacionId: string; estado: string; creados: number; actualizados: number; invalidas: number }>> {
  const periodo = parsePeriodo(str(fd, "periodo"));
  if (!periodo) return { ok: false, error: { code: "VALIDATION", message: "Indica el periodo (YYYY-MM)." } };
  const archivo = await archivoDeForm(fd);
  if (!archivo) return { ok: false, error: { code: "VALIDATION", message: "Adjunta un archivo .xlsx o .csv válido." } };
  const modo = str(fd, "modo") === "TODO_O_NADA" ? "TODO_O_NADA" : "PARCIAL";
  try {
    const r = await aplicarImportacion(archivo.buffer, archivo.extension, periodo, modo, archivo.nombre);
    revalidatePath("/uso-modulos");
    revalidatePath("/uso-modulos/importaciones");
    return { ok: true, data: r };
  } catch (e) {
    return fail(e);
  }
}
