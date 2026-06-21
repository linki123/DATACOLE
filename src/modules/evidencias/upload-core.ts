import { randomUUID } from "node:crypto";
import path from "node:path";
import { ValidationError } from "@/lib/errors";
import type { StorageProvider } from "@/lib/storage";
import { EVIDENCIA_MAX_BYTES, EVIDENCIA_MIME_EXT } from "@/modules/evidencias/constants";

/**
 * Lógica de subida de evidencias SIN acceso a Prisma ni a la sesión, para poder
 * probarse de forma aislada (validación + compensación). El servicio inyecta el
 * `StorageProvider` y la función de persistencia.
 */

export type ArchivoEntrada = { nombre: string; tipoMime: string; tamanoBytes: number; buffer: Buffer };

/** Nombre original saneado: solo basename, caracteres seguros, longitud acotada. */
export function sanitizeNombre(nombre: string): string {
  const base = nombre.replace(/^.*[\\/]/, "").replace(/[^\w.\- ]+/g, "_").trim();
  return base.slice(0, 200) || "evidencia";
}

/** Valida tamaño, tipo MIME y extensión; devuelve el nombre saneado y la extensión. */
export function prepararArchivo(file: ArchivoEntrada): { safeNombre: string; ext: string } {
  if (file.tamanoBytes <= 0 || file.buffer.length === 0) throw new ValidationError("El archivo está vacío.");
  if (file.tamanoBytes > EVIDENCIA_MAX_BYTES) {
    throw new ValidationError(`El archivo supera el tamaño máximo (${Math.floor(EVIDENCIA_MAX_BYTES / (1024 * 1024))} MiB).`);
  }
  const extensionesValidas = EVIDENCIA_MIME_EXT[file.tipoMime];
  if (!extensionesValidas) throw new ValidationError("Tipo de archivo no permitido.");
  const safeNombre = sanitizeNombre(file.nombre);
  const ext = path.extname(safeNombre).toLowerCase();
  if (!extensionesValidas.includes(ext)) throw new ValidationError("La extensión del archivo no coincide con su tipo.");
  return { safeNombre, ext };
}

/**
 * Guarda el binario y luego persiste metadatos; si la persistencia falla, borra el
 * archivo recién guardado (compensación). Si la limpieza falla, registra sin exponer rutas.
 */
export async function subirEvidenciaCore(
  storage: StorageProvider,
  persistir: (data: { storageKey: string; nombre: string; tipoMime: string; tamanoBytes: number }) => Promise<{ id: string }>,
  file: ArchivoEntrada,
): Promise<{ id: string }> {
  const { safeNombre, ext } = prepararArchivo(file);
  const storageKey = `${randomUUID()}${ext}`;

  await storage.put(storageKey, file.buffer, file.tipoMime);
  try {
    return await persistir({ storageKey, nombre: safeNombre, tipoMime: file.tipoMime, tamanoBytes: file.tamanoBytes });
  } catch (dbError) {
    try {
      await storage.delete(storageKey);
    } catch {
      console.error("Fallo al compensar evidencia huérfana en el almacenamiento.");
    }
    throw dbError;
  }
}
