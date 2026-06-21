import { promises as fs } from "node:fs";
import path from "node:path";

/**
 * Abstracción de almacenamiento de archivos (ARCHITECTURE §19). Los binarios NO
 * se guardan en PostgreSQL: solo metadatos. En desarrollo se usa el sistema de
 * archivos local; en producción se implementará un proveedor S3-compatible bajo
 * esta misma interfaz (queda como contrato en esta fase, sin SDK instalado).
 */
export interface StorageProvider {
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
}

const BASE_DIR = process.env.STORAGE_LOCAL_DIR ?? "./var/uploads";

/** Resuelve la ruta física de una clave plana, rechazando cualquier separador o `..`. */
function resolveKeyPath(key: string): string {
  if (!key || key.includes("..") || key.includes("/") || key.includes("\\") || path.isAbsolute(key)) {
    throw new Error("storageKey inválido.");
  }
  return path.join(BASE_DIR, key);
}

class LocalStorageProvider implements StorageProvider {
  async put(key: string, data: Buffer): Promise<void> {
    const full = resolveKeyPath(key);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, data);
  }
  async get(key: string): Promise<Buffer> {
    return fs.readFile(resolveKeyPath(key));
  }
  async delete(key: string): Promise<void> {
    await fs.rm(resolveKeyPath(key), { force: true });
  }
  async exists(key: string): Promise<boolean> {
    try {
      await fs.access(resolveKeyPath(key));
      return true;
    } catch {
      return false;
    }
  }
}

let provider: StorageProvider | null = null;

/** Proveedor activo. Hoy solo "local"; S3 se añadirá implementando `StorageProvider`. */
export function getStorageProvider(): StorageProvider {
  if (!provider) {
    provider = new LocalStorageProvider();
  }
  return provider;
}
