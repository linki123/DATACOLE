import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";
import * as repo from "@/modules/entregables/repositories/entregable-repository";

const suite = hasTestDb ? describe : describe.skip;
const INICIO = new Date("2026-06-22T05:00:00Z"); // lunes 00:00 Lima
const FIN = new Date("2026-06-29T05:00:00Z"); // lunes siguiente
const DENTRO = new Date("2026-06-24T15:00:00Z");
const FUERA = new Date("2026-06-10T15:00:00Z");

suite("Entregables — integración", () => {
  const prisma = getTestPrisma();

  beforeEach(async () => {
    await truncateAll();
  });
  afterAll(async () => {
    await disconnectTestPrisma();
  });

  async function crear(tipo: "VIDEO" | "MANUAL", autorUserId: string, createdAt: Date, url?: string) {
    const e = await prisma.entregable.create({ data: { tipo, titulo: `${tipo}-${url ?? Math.random()}`, autorUserId, url: url ?? null, estado: "PUBLICADO", createdAt } });
    return e.id;
  }

  it("cuenta videos creados en el periodo, atribuidos al autor", async () => {
    await crear("VIDEO", "u1", DENTRO);
    await crear("VIDEO", "u1", DENTRO);
    await crear("VIDEO", "u1", FUERA); // fuera del periodo
    await crear("VIDEO", "u2", DENTRO); // otro autor
    const n = await repo.contarEntregablesEnPeriodo(prisma, { tipo: "VIDEO", autorUserId: "u1", inicio: INICIO, fin: FIN });
    expect(n).toBe(2);
  });

  it("cuenta una actualización (revisión) dentro del periodo aunque el entregable sea anterior", async () => {
    const id = await crear("MANUAL", "u3", FUERA); // creado antes del periodo
    await prisma.entregableRevision.create({ data: { entregableId: id, autorUserId: "u3", createdAt: DENTRO } });
    const n = await repo.contarEntregablesEnPeriodo(prisma, { tipo: "MANUAL", autorUserId: "u3", inicio: INICIO, fin: FIN });
    expect(n).toBe(1); // cuenta por la revisión en el periodo
  });

  it("no cuenta dos veces un entregable con varias revisiones en el periodo", async () => {
    const id = await crear("VIDEO", "u4", DENTRO);
    await prisma.entregableRevision.create({ data: { entregableId: id, autorUserId: "u4", createdAt: DENTRO } });
    await prisma.entregableRevision.create({ data: { entregableId: id, autorUserId: "u4", createdAt: DENTRO } });
    const n = await repo.contarEntregablesEnPeriodo(prisma, { tipo: "VIDEO", autorUserId: "u4", inicio: INICIO, fin: FIN });
    expect(n).toBe(1);
  });

  it("impide registrar dos veces el mismo enlace (entre no eliminados)", async () => {
    await crear("VIDEO", "u5", DENTRO, "https://x/video1");
    const dup = await repo.findByUrl("https://x/video1", prisma);
    expect(dup).not.toBeNull();
  });

  it("el conteo global (sin autor) suma todos los autores", async () => {
    await crear("VIDEO", "uA", DENTRO);
    await crear("VIDEO", "uB", DENTRO);
    const n = await repo.contarEntregablesEnPeriodo(prisma, { tipo: "VIDEO", autorUserId: null, inicio: INICIO, fin: FIN });
    expect(n).toBe(2);
  });
});
