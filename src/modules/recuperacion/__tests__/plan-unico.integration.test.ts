import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";

vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn(), requireUser: vi.fn(), requireRole: vi.fn() }));
import { asegurarPlanColegioEnTx } from "@/modules/recuperacion/services/plan-service";

const suite = hasTestDb ? describe : describe.skip;

suite("Ruta de Inducciones — un único plan vigente por colegio", () => {
  const prisma = getTestPrisma();

  async function colegio(nombre: string): Promise<string> {
    return (await prisma.colegio.create({ data: { nombre, activo: true } })).id;
  }
  function vigentes(colegioId: string): Promise<number> {
    return prisma.planRecuperacion.count({ where: { colegioId, vigente: true } });
  }

  beforeEach(async () => { await truncateAll(); });
  afterAll(async () => { await disconnectTestPrisma(); });

  it("asegurar el plan es idempotente: nunca crea un segundo plan vigente (sin generación manual)", async () => {
    const c = await colegio("C1");
    const a = await asegurarPlanColegioEnTx(prisma, { colegioId: c, actorUserId: null });
    expect(a.creado).toBe(true);
    // Repetir NO genera un duplicado (la generación es automática e idempotente).
    const b = await asegurarPlanColegioEnTx(prisma, { colegioId: c, actorUserId: null });
    expect(b.creado).toBe(false);
    expect(b.id).toBe(a.id);
    expect(await vigentes(c)).toBe(1);
    expect(await prisma.planRecuperacion.count({ where: { colegioId: c } })).toBe(1);
  });

  it("el índice único parcial impide insertar un segundo plan vigente para el mismo colegio", async () => {
    const c = await colegio("C2");
    await asegurarPlanColegioEnTx(prisma, { colegioId: c, actorUserId: null });
    // Intento directo de crear OTRO plan vigente → viola el único parcial (P2002).
    await expect(prisma.planRecuperacion.create({ data: { colegioId: c, estado: "ABIERTO", vigente: true } })).rejects.toThrow();
    expect(await vigentes(c)).toBe(1);
  });

  it("un plan legacy NO vigente puede coexistir, pero solo cuenta uno como vigente", async () => {
    const c = await colegio("C3");
    // Plan legacy cerrado (no vigente) + el vigente actual.
    await prisma.planRecuperacion.create({ data: { colegioId: c, estado: "CERRADO", vigente: false } });
    await asegurarPlanColegioEnTx(prisma, { colegioId: c, actorUserId: null });
    expect(await vigentes(c)).toBe(1);
  });

  it("el cliente Prisma ya no expone los modelos de soporte retirados (Consulta/Incidencia/Bloqueo/Ticket)", () => {
    const cliente = prisma as unknown as Record<string, unknown>;
    for (const modelo of ["consulta", "incidencia", "bloqueo", "ticket", "ticketEvento", "ticketAdjunto", "slaPolicy", "categoriaTicket"]) {
      expect(cliente[modelo]).toBeUndefined();
    }
  });
});
