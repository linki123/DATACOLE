import { promises as fs } from "node:fs";
import path from "node:path";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getS3Env, storageProvider } from "@/lib/env";
import { logger } from "@/lib/logger";

/**
 * Abstracción de almacenamiento de archivos (ARCHITECTURE §19). Los binarios NO
 * se guardan en PostgreSQL: solo metadatos. En desarrollo se usa el sistema de
 * archivos local; en producción (`STORAGE_PROVIDER=s3`) se usa un proveedor
 * S3-compatible bajo esta MISMA interfaz. La descarga sigue siendo por ruta
 * protegida (la app autoriza y transmite el objeto vía GetObject): nunca se
 * exponen bucket, storageKey ni URLs públicas.
 */
export interface StorageProvider {
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
}

/** Rechaza claves con separadores, `..` o rutas absolutas (las claves son planas y aleatorias). */
function assertFlatKey(key: string): void {
  if (!key || key.includes("..") || key.includes("/") || key.includes("\\") || path.isAbsolute(key)) {
    throw new Error("storageKey inválido.");
  }
}

// --- Proveedor local (solo desarrollo) ---

const BASE_DIR = process.env.STORAGE_LOCAL_DIR ?? "./var/uploads";

class LocalStorageProvider implements StorageProvider {
  private resolve(key: string): string {
    assertFlatKey(key);
    return path.join(BASE_DIR, key);
  }
  async put(key: string, data: Buffer): Promise<void> {
    const full = this.resolve(key);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, data);
  }
  async get(key: string): Promise<Buffer> {
    return fs.readFile(this.resolve(key));
  }
  async delete(key: string): Promise<void> {
    await fs.rm(this.resolve(key), { force: true });
  }
  async exists(key: string): Promise<boolean> {
    try {
      await fs.access(this.resolve(key));
      return true;
    } catch {
      return false;
    }
  }
}

// --- Proveedor S3-compatible (producción) ---

/** Subconjunto del cliente S3 necesario (permite inyectar un cliente simulado en pruebas). */
export type S3Like = Pick<S3Client, "send">;

export class S3StorageProvider implements StorageProvider {
  constructor(private readonly deps: { client: S3Like; bucket: string; prefix: string }) {}

  private objectKey(key: string): string {
    assertFlatKey(key);
    return `${this.deps.prefix}${key}`;
  }

  /** Traduce errores del SDK a un mensaje seguro y registra solo la operación (sin claves ni credenciales). */
  private fail(op: string, error: unknown): never {
    logger.error("storage S3: operación fallida", { op, error: error instanceof Error ? error.name : "desconocido" });
    throw new Error("Error de almacenamiento.");
  }

  async put(key: string, data: Buffer, contentType: string): Promise<void> {
    try {
      await this.deps.client.send(
        new PutObjectCommand({ Bucket: this.deps.bucket, Key: this.objectKey(key), Body: data, ContentType: contentType }),
      );
    } catch (error) {
      this.fail("put", error);
    }
  }

  async get(key: string): Promise<Buffer> {
    try {
      const res = await this.deps.client.send(new GetObjectCommand({ Bucket: this.deps.bucket, Key: this.objectKey(key) }));
      if (!res.Body) throw new Error("Objeto vacío.");
      const bytes = await res.Body.transformToByteArray();
      return Buffer.from(bytes);
    } catch (error) {
      this.fail("get", error);
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await this.deps.client.send(new DeleteObjectCommand({ Bucket: this.deps.bucket, Key: this.objectKey(key) }));
    } catch (error) {
      this.fail("delete", error);
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      await this.deps.client.send(new HeadObjectCommand({ Bucket: this.deps.bucket, Key: this.objectKey(key) }));
      return true;
    } catch {
      return false;
    }
  }
}

/** Normaliza el prefijo (sin barra inicial, con barra final si no está vacío). */
function normalizePrefix(raw: string | undefined): string {
  const p = (raw ?? "").replace(/^\/+/, "").trim();
  if (!p) return "";
  return p.endsWith("/") ? p : `${p}/`;
}

function buildS3Provider(): S3StorageProvider {
  const env = getS3Env();
  const client = new S3Client({
    region: env.S3_REGION,
    ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT } : {}),
    ...(env.S3_FORCE_PATH_STYLE === "true" ? { forcePathStyle: true } : {}),
    ...(env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY
      ? { credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY } }
      : {}),
  });
  return new S3StorageProvider({ client, bucket: env.S3_BUCKET, prefix: normalizePrefix(env.S3_PREFIX) });
}

let provider: StorageProvider | null = null;

/** Proveedor activo según `STORAGE_PROVIDER` (default local). Las variables de S3 solo se exigen si se usa S3. */
export function getStorageProvider(): StorageProvider {
  if (!provider) {
    provider = storageProvider() === "s3" ? buildS3Provider() : new LocalStorageProvider();
  }
  return provider;
}
