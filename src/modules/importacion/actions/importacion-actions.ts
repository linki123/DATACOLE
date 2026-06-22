"use server";

import { revalidatePath } from "next/cache";
import { failFromError } from "@/lib/action-helpers";
import { IMPORT_EXTENSIONES, IMPORT_MAX_BYTES, IMPORT_MIME } from "@/modules/importacion/constants";
import { previsualizarImportacion, importarColegios } from "@/modules/importacion/services/importacion-service";
import type { DuplicadoEstrategia, ImportacionPreview, ImportacionResultado, ModoImport } from "@/modules/importacion/types";
import type { ActionResult } from "@/types";

function leerEstrategia(fd: FormData): DuplicadoEstrategia {
  const v = String(fd.get("estrategia") ?? "");
  return v === "omitir" || v === "actualizar" ? v : "rechazar";
}
function leerModo(fd: FormData): ModoImport {
  return String(fd.get("modo") ?? "") === "todo_o_nada" ? "todo_o_nada" : "parcial";
}

/** Extrae y valida el archivo (extensión + MIME + tamaño) sin confiar en la ruta del nombre. */
async function leerArchivo(fd: FormData): Promise<{ buffer: Buffer; filename: string } | ActionResult<never>> {
  const file = fd.get("file");
  if (!(file instanceof File)) {
    return { ok: false, error: { code: "VALIDATION", message: "Adjunta un archivo .csv o .xlsx." } };
  }
  const nombre = file.name.toLowerCase();
  if (!IMPORT_EXTENSIONES.some((ext) => nombre.endsWith(ext))) {
    return { ok: false, error: { code: "VALIDATION", message: "Formato no soportado. Use .csv o .xlsx." } };
  }
  if (file.type && !IMPORT_MIME.has(file.type)) {
    return { ok: false, error: { code: "VALIDATION", message: "Tipo de archivo no permitido." } };
  }
  if (file.size > IMPORT_MAX_BYTES) {
    return { ok: false, error: { code: "VALIDATION", message: `El archivo supera ${Math.round(IMPORT_MAX_BYTES / 1024 / 1024)} MiB.` } };
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  return { buffer, filename: file.name };
}

export async function previsualizarImportacionAction(
  _prev: ActionResult<ImportacionPreview> | undefined,
  fd: FormData,
): Promise<ActionResult<ImportacionPreview>> {
  const archivo = await leerArchivo(fd);
  if ("ok" in archivo) return archivo;
  try {
    const preview = await previsualizarImportacion(archivo, leerEstrategia(fd));
    return { ok: true, data: preview };
  } catch (error) {
    return failFromError(error);
  }
}

export async function importarColegiosAction(
  _prev: ActionResult<ImportacionResultado> | undefined,
  fd: FormData,
): Promise<ActionResult<ImportacionResultado>> {
  const archivo = await leerArchivo(fd);
  if ("ok" in archivo) return archivo;
  try {
    const resultado = await importarColegios(archivo, { estrategia: leerEstrategia(fd), modo: leerModo(fd) });
    revalidatePath("/colegios");
    return { ok: true, data: resultado };
  } catch (error) {
    return failFromError(error);
  }
}
