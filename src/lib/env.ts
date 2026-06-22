import { z } from "zod";

/**
 * Validación de entorno **segmentada y perezosa** (Fase 10).
 *
 * No se valida nada en el momento de importar el módulo: hacerlo rompería
 * `next build`, las pruebas y los entornos donde S3 o E2E no se usan. Cada
 * segmento se valida bajo demanda (cacheado) y solo cuando realmente se necesita.
 *
 * Reglas de seguridad:
 *  - Los errores nombran las variables faltantes, **nunca** sus valores.
 *  - Las variables de S3 solo se exigen con `STORAGE_PROVIDER=s3`.
 *  - `JOBS_SECRET` se exige en producción o cuando el endpoint de jobs está habilitado.
 *  - `RATE_LIMIT_KEY_SECRET` se exige en producción.
 */

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/** Error de configuración con nombres de variables (sin valores). */
export class EnvError extends Error {
  constructor(public readonly missing: string[], segment: string) {
    super(`Configuración inválida (${segment}): faltan o son inválidas las variables: ${missing.join(", ")}.`);
    this.name = "EnvError";
  }
}

function parseOrThrow<T>(schema: z.ZodType<T>, segment: string): T {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    const missing = [...new Set(result.error.issues.map((i) => String(i.path[0] ?? "?")))];
    throw new EnvError(missing, segment);
  }
  return result.data;
}

function memo<T>(fn: () => T): () => T {
  let cached: { v: T } | null = null;
  return () => (cached ??= { v: fn() }).v;
}

// --- Base ---
const baseSchema = z.object({ DATABASE_URL: z.string().min(1) });
export const getBaseEnv = memo(() => parseOrThrow(baseSchema, "base"));

// --- Auth ---
const authSchema = z.object({
  AUTH_SECRET: isProduction() ? z.string().min(1) : z.string().min(1).optional(),
  AUTH_URL: z.string().url().optional(),
});
export const getAuthEnv = memo(() => parseOrThrow(authSchema, "auth"));

// --- Jobs ---
/** El endpoint de jobs está habilitado solo si hay secreto configurado. */
export function jobsEndpointEnabled(): boolean {
  return Boolean(process.env.JOBS_SECRET);
}
const jobsSchema = z.object({
  JOBS_SECRET: isProduction() ? z.string().min(16) : z.string().min(1).optional(),
  JOBS_LOCK_SECONDS: z.coerce.number().int().positive().optional(),
});
export const getJobsEnv = memo(() => parseOrThrow(jobsSchema, "jobs"));

// --- Almacenamiento ---
export type StorageKind = "local" | "s3";
export function storageProvider(): StorageKind {
  return process.env.STORAGE_PROVIDER === "s3" ? "s3" : "local";
}
const s3Schema = z.object({
  S3_BUCKET: z.string().min(1),
  S3_REGION: z.string().min(1),
  // Credenciales: explícitas o vía cadena por defecto del SDK (perfil/instancia).
  S3_ACCESS_KEY_ID: z.string().min(1).optional(),
  S3_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  S3_ENDPOINT: z.string().url().optional(),
  S3_PREFIX: z.string().optional(),
  S3_FORCE_PATH_STYLE: z.enum(["true", "false"]).optional(),
});
export type S3Env = z.infer<typeof s3Schema>;
export const getS3Env = memo((): S3Env => parseOrThrow(s3Schema, "s3"));

const localStorageSchema = z.object({ STORAGE_LOCAL_DIR: z.string().optional() });
export const getLocalStorageEnv = memo(() => parseOrThrow(localStorageSchema, "storage-local"));

// --- Reportes ---
const reportsSchema = z.object({
  REPORTES_MAX_FILAS: z.coerce.number().int().positive().max(100_000).optional(),
});
export const getReportsEnv = memo(() => parseOrThrow(reportsSchema, "reportes"));
export function reportesMaxFilas(): number {
  return getReportsEnv().REPORTES_MAX_FILAS ?? 5000;
}

// --- Rate limiting ---
const DEV_RATE_SECRET = "dev-only-rate-limit-secret-not-for-production";
const rateLimitSchema = z.object({
  RATE_LIMIT_KEY_SECRET: isProduction() ? z.string().min(16) : z.string().min(1).optional(),
});
export const getRateLimitEnv = memo(() => parseOrThrow(rateLimitSchema, "rate-limit"));
/** Secreto HMAC para anonimizar claves de rate limit. En dev cae a un valor fijo. */
export function rateLimitKeySecret(): string {
  return getRateLimitEnv().RATE_LIMIT_KEY_SECRET ?? DEV_RATE_SECRET;
}

// --- Proxy / IP ---
export function trustProxyHeaders(): boolean {
  return process.env.TRUST_PROXY_HEADERS === "true";
}

// --- E2E (solo para pruebas end-to-end) ---
const e2eSchema = z.object({ E2E_DATABASE_URL: z.string().min(1) });
export const getE2EEnv = memo(() => parseOrThrow(e2eSchema, "e2e"));

/**
 * Comprobación usada por `check:env`. Valida los segmentos pertinentes según la
 * configuración actual y devuelve los nombres faltantes (nunca los valores).
 */
export function checkEnv(): { ok: boolean; problems: { segment: string; missing: string[] }[] } {
  const problems: { segment: string; missing: string[] }[] = [];
  const run = (segment: string, fn: () => unknown) => {
    try {
      fn();
    } catch (e) {
      if (e instanceof EnvError) problems.push({ segment, missing: e.missing });
      else problems.push({ segment, missing: ["<error>"] });
    }
  };
  run("base", getBaseEnv);
  run("auth", getAuthEnv);
  if (isProduction() || jobsEndpointEnabled()) run("jobs", getJobsEnv);
  if (storageProvider() === "s3") run("s3", getS3Env);
  run("reportes", getReportsEnv);
  if (isProduction()) run("rate-limit", getRateLimitEnv);
  return { ok: problems.length === 0, problems };
}
