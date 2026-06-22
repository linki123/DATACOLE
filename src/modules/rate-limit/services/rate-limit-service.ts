import { createHmac } from "node:crypto";
import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import { rateLimitKeySecret } from "@/lib/env";
import { logger } from "@/lib/logger";
import * as repo from "@/modules/rate-limit/repositories/rate-limit-repository";

/**
 * Rate limiting respaldado en PostgreSQL (Fase 10). Multi-instancia, incremento
 * atómico, límites por acción y tiempo restante. La clave se anonimiza con HMAC
 * (secreto independiente `RATE_LIMIT_KEY_SECRET`): nunca se almacena IP, usuario
 * ni contraseña en claro.
 */

export type RateRule = { action: string; limit: number; windowMs: number };
export type RateResult = { allowed: boolean; remaining: number; retryAfterSeconds: number; limit: number };
export type FailPolicy = "open" | "closed";

const MIN = 60_000;

/** Reglas por acción (límites conservadores; ajustables sin tocar la lógica). */
export const RATE_RULES = {
  loginIp: { action: "login:ip", limit: 30, windowMs: 5 * MIN },
  loginUser: { action: "login:user", limit: 10, windowMs: 5 * MIN },
  loginIpUser: { action: "login:ip-user", limit: 8, windowMs: 5 * MIN },
  password: { action: "password", limit: 10, windowMs: 10 * MIN },
  reportes: { action: "reportes", limit: 20, windowMs: 1 * MIN },
  jobs: { action: "jobs", limit: 60, windowMs: 1 * MIN },
  fileUpload: { action: "file:upload", limit: 30, windowMs: 1 * MIN },
  fileDownload: { action: "file:download", limit: 120, windowMs: 1 * MIN },
} as const satisfies Record<string, RateRule>;

function hashKey(action: string, identifier: string): string {
  return createHmac("sha256", rateLimitKeySecret()).update(`${action}:${identifier}`).digest("hex");
}

/**
 * Consume una unidad del bucket. `failPolicy` define el comportamiento ante un
 * fallo del limiter: por defecto "open" (degradar disponible) porque el control
 * primario —credenciales o `JOBS_SECRET`— sigue exigiendo la BD; el fallo NUNCA se
 * ignora en silencio: se registra como `error` para alertar.
 */
export async function consume(
  rule: RateRule,
  identifier: string,
  opts?: { failPolicy?: FailPolicy; db?: PrismaClient },
): Promise<RateResult> {
  const db = opts?.db ?? prisma;
  const now = Date.now();
  const windowStart = new Date(Math.floor(now / rule.windowMs) * rule.windowMs);
  const expiresAt = new Date(windowStart.getTime() + rule.windowMs);
  const keyHash = hashKey(rule.action, identifier);
  try {
    const count = await repo.incrementarBucket(db, rule.action, keyHash, windowStart, expiresAt);
    // Limpieza oportunista: solo al abrir una ventana nueva y de forma probabilística.
    if (count === 1 && Math.random() < 0.05) {
      void repo.purgarExpirados(db).catch((e) => logger.warn("rate-limit: purga fallida", { error: String(e) }));
    }
    const allowed = count <= rule.limit;
    return {
      allowed,
      remaining: Math.max(0, rule.limit - count),
      retryAfterSeconds: allowed ? 0 : Math.ceil((expiresAt.getTime() - now) / 1000),
      limit: rule.limit,
    };
  } catch (error) {
    logger.error("rate-limit: fallo del limiter", { action: rule.action, error: String(error) });
    if ((opts?.failPolicy ?? "open") === "closed") {
      return { allowed: false, remaining: 0, retryAfterSeconds: Math.ceil(rule.windowMs / 1000), limit: rule.limit };
    }
    return { allowed: true, remaining: rule.limit, retryAfterSeconds: 0, limit: rule.limit };
  }
}

/** Login: combina límites por origen, por usuario normalizado y por origen+usuario. */
export async function consumeLogin(
  ip: string,
  usuarioNormalizado: string,
  opts?: { db?: PrismaClient },
): Promise<RateResult> {
  const results = await Promise.all([
    consume(RATE_RULES.loginIp, ip, opts),
    consume(RATE_RULES.loginUser, usuarioNormalizado, opts),
    consume(RATE_RULES.loginIpUser, `${ip}|${usuarioNormalizado}`, opts),
  ]);
  const blocked = results.find((r) => !r.allowed);
  return blocked ?? results.reduce((a, b) => (a.remaining <= b.remaining ? a : b));
}
