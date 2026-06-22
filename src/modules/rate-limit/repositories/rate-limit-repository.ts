import { randomUUID } from "node:crypto";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";

/**
 * Incremento atómico del contador del bucket (acción + keyHash + ventana) mediante
 * `INSERT ... ON CONFLICT DO UPDATE` en una sola sentencia → seguro entre varias
 * instancias. Devuelve el contador resultante de la ventana actual.
 */
export async function incrementarBucket(
  db: PrismaClient,
  action: string,
  keyHash: string,
  windowStart: Date,
  expiresAt: Date,
): Promise<number> {
  const id = randomUUID();
  const rows = await db.$queryRaw<Array<{ count: number }>>(Prisma.sql`
    INSERT INTO "RateLimit" ("id", "action", "keyHash", "windowStart", "count", "expiresAt", "createdAt", "updatedAt")
    VALUES (${id}, ${action}, ${keyHash}, ${windowStart}, 1, ${expiresAt}, now(), now())
    ON CONFLICT ("action", "keyHash", "windowStart")
    DO UPDATE SET "count" = "RateLimit"."count" + 1, "updatedAt" = now()
    RETURNING "count"
  `);
  return Number(rows[0]?.count ?? 1);
}

/** Purga oportunista de filas expiradas (acotada por el índice de `expiresAt`). */
export async function purgarExpirados(db: PrismaClient): Promise<void> {
  await db.$executeRaw(Prisma.sql`DELETE FROM "RateLimit" WHERE "expiresAt" < now()`);
}
