import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";

vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn(), requireUser: vi.fn(), requireRole: vi.fn() }));
import { asegurarPlanColegioEnTx } from "@/modules/recuperacion/services/plan-service";
import * as repo from "@/modules/recuperacion/repositories/plan-repository";
import { seleccionarInduccion } from "@/modules/recuperacion/navegacion";

const suite = hasTestDb ? describe : describe.skip;

suite("Ruta de Inducciones — navegación sin efectos secundarios (404s)", () => {
  const prisma = getTestPrisma();

  beforeEach(async () => {
    await truncateAll();
    // Plantilla oficial: 2 inducciones activas con sus criterios (las copia el alta del plan).
    await prisma.induccion.create({ data: { code: "WEB", nombre: "Web y Data", orden: 0, activo: true, tareas: { create: [{ titulo: "Web actualizada", orden: 0, peso: 1 }, { titulo: "Organigrama", orden: 1, peso: 1 }] } } });
    await prisma.induccion.create({ data: { code: "PEN", nombre: "Pensiones", orden: 1, activo: true, tareas: { create: [{ titulo: "Tarifario", orden: 0, peso: 1 }] } } });
  });
  afterAll(async () => { await disconnectTestPrisma(); });

  async function planDe(nombre: string): Promise<string> {
    const c = await prisma.colegio.create({ data: { nombre, activo: true } });
    const r = await asegurarPlanColegioEnTx(prisma, { colegioId: c.id, actorUserId: null });
    return r.id;
  }

  it("abrir el detalle de un plan (lectura) NO crea planes, inducciones ni criterios", async () => {
    const planId = await planDe("Colegio Nav");
    const before = {
      planes: await prisma.planRecuperacion.count(),
      inducciones: await prisma.planInduccion.count({ where: { deletedAt: null } }),
      criterios: await prisma.tareaPlan.count({ where: { deletedAt: null } }),
    };

    const detalle = await repo.getPlanById(planId, prisma);
    expect(detalle).not.toBeNull();
    expect(detalle!.inducciones.length).toBe(2);
    expect(detalle!.inducciones[0]!.tareas.length).toBeGreaterThan(0);

    const after = {
      planes: await prisma.planRecuperacion.count(),
      inducciones: await prisma.planInduccion.count({ where: { deletedAt: null } }),
      criterios: await prisma.tareaPlan.count({ where: { deletedAt: null } }),
    };
    expect(after).toEqual(before);
  });

  it("el query `induccion` válido abre esa inducción del plan solicitado", async () => {
    const planId = await planDe("Colegio Sel");
    const detalle = await repo.getPlanById(planId, prisma);
    const segunda = detalle!.inducciones[1]!;
    expect(seleccionarInduccion(detalle!.inducciones, segunda.id)?.id).toBe(segunda.id);
  });

  it("un query `induccion` de OTRO plan se ignora: se abre la primera del plan solicitado (sin 404)", async () => {
    const planA = await planDe("Colegio A");
    const planB = await planDe("Colegio B");
    const a = await repo.getPlanById(planA, prisma);
    const b = await repo.getPlanById(planB, prisma);
    const ajena = b!.inducciones[0]!.id; // inducción que pertenece al plan B, no al A

    expect(a!.inducciones.some((i) => i.id === ajena)).toBe(false);
    expect(seleccionarInduccion(a!.inducciones, ajena)?.id).toBe(a!.inducciones[0]!.id);
  });
});
