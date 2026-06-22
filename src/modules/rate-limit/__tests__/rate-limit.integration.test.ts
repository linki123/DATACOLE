import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";
import { consume, consumeLogin, type RateRule } from "@/modules/rate-limit/services/rate-limit-service";

const suite = hasTestDb ? describe : describe.skip;
const rule: RateRule = { action: "test:rl", limit: 3, windowMs: 60_000 };

suite("Rate limiting respaldado en PostgreSQL", () => {
  const prisma = getTestPrisma();

  beforeEach(async () => {
    await truncateAll();
  });
  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("incrementa y bloquea al superar el límite (con Retry-After)", async () => {
    const r1 = await consume(rule, "k", { db: prisma });
    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(2);
    await consume(rule, "k", { db: prisma });
    const r3 = await consume(rule, "k", { db: prisma });
    expect(r3.allowed).toBe(true);
    expect(r3.remaining).toBe(0);
    const r4 = await consume(rule, "k", { db: prisma });
    expect(r4.allowed).toBe(false);
    expect(r4.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("claves distintas no comparten bucket", async () => {
    for (let i = 0; i < 3; i++) await consume(rule, "a", { db: prisma });
    expect((await consume(rule, "a", { db: prisma })).allowed).toBe(false);
    expect((await consume(rule, "b", { db: prisma })).allowed).toBe(true);
  });

  it("incremento concurrente es atómico (sin conteos perdidos)", async () => {
    const big: RateRule = { action: "test:conc", limit: 100, windowMs: 60_000 };
    const results = await Promise.all(Array.from({ length: 10 }, () => consume(big, "k", { db: prisma })));
    const counts = results.map((r) => big.limit - r.remaining);
    expect(new Set(counts).size).toBe(10); // 1..10 únicos → ningún incremento se perdió
  });

  it("login combina dimensiones: bloquea por usuario aunque cambie la IP", async () => {
    for (let i = 0; i < 10; i++) await consumeLogin(`10.0.0.${i}`, "user@x", { db: prisma });
    const blocked = await consumeLogin("10.0.0.250", "user@x", { db: prisma });
    expect(blocked.allowed).toBe(false);
  });
});
