import type { Prisma } from "@/generated/prisma/client";
import type { DbClient } from "@/lib/db";

export type AuditActionValue = "INSERT" | "UPDATE" | "DELETE" | "SOFT_DELETE";

export type AuditInput = {
  actorUserId?: string | null;
  action: AuditActionValue;
  entity: string;
  entityId?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
};

// Nunca se persisten contraseñas, hashes, tokens ni secretos en la auditoría.
// Coincidencia precisa: nombres exactos + contención de hash/token/secret/etc.,
// para no redactar banderas legítimas como `passwordUpdated`.
const SENSITIVE_EXACT = new Set([
  "password",
  "currentpassword",
  "newpassword",
  "passwordhash",
  "token",
  "secret",
  "authorization",
  "cookie",
  "credential",
  "apikey",
]);
const SENSITIVE_CONTAINS = /(passwordhash|secret|token|authorization|cookie|apikey|credential)/;

function isSensitiveKey(key: string): boolean {
  const normalized = key.toLowerCase();
  return SENSITIVE_EXACT.has(normalized) || SENSITIVE_CONTAINS.test(normalized);
}

function redact(value: Record<string, unknown> | null | undefined): Record<string, unknown> | undefined {
  if (!value) {
    return undefined;
  }
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value)) {
    out[key] = isSensitiveKey(key) ? "[REDACTED]" : val;
  }
  return out;
}

/**
 * Escribe un registro de auditoría DENTRO de la transacción recibida (`db`), de
 * forma atómica con la mutación. Redacta claves sensibles por defensa en
 * profundidad (ARCHITECTURE.md §18).
 */
export async function recordAudit(db: DbClient, input: AuditInput): Promise<void> {
  await db.auditLog.create({
    data: {
      actorUserId: input.actorUserId ?? null,
      action: input.action,
      entity: input.entity,
      entityId: input.entityId ?? null,
      beforeJson: redact(input.before) as Prisma.InputJsonValue | undefined,
      afterJson: redact(input.after) as Prisma.InputJsonValue | undefined,
    },
  });
}
