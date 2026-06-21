import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";

vi.mock("@/lib/permissions", () => ({
  requirePermission: vi.fn(),
  requireUser: vi.fn(),
  requireRole: vi.fn(),
}));
import {
  agregarInduccionCore,
  cambiarAvanceCore,
  cambiarEstadoCore,
  crearPlanCore,
} from "@/modules/recuperacion/services/plan-service";
import * as evidenciaRepo from "@/modules/evidencias/repositories/evidencia-repository";

const suite = hasTestDb ? describe : describe.skip;

suite("Recuperación — integración con PostgreSQL", () => {
  const prisma = getTestPrisma();

  async function createColegio(nombre: string): Promise<string> {
    const c = await prisma.colegio.create({ data: { nombre, activo: true } });
    return c.id;
  }

  async function createDiagnosticoFinalizado(colegioId: string, nivelCode: string | null, estado: "BORRADOR" | "FINALIZADO" = "FINALIZADO"): Promise<string> {
    const d = await prisma.diagnostico.create({
      data: { colegioId, estado, escalaSnapshot: [], valorMaximoEscala: 4, nivelCode, nivelNombre: nivelCode },
    });
    return d.id;
  }

  async function createInduccionConTareas(): Promise<string> {
    const ind = await prisma.induccion.create({
      data: {
        code: "ONB",
        nombre: "Onboarding",
        activo: true,
        tareas: { create: [{ titulo: "Tarea A", orden: 0, peso: 1 }, { titulo: "Tarea B", orden: 1, peso: 1 }] },
      },
    });
    return ind.id;
  }

  beforeEach(async () => {
    await truncateAll();
  });

  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("crea un plan desde un diagnóstico finalizado REGULAR", async () => {
    const colegioId = await createColegio("Colegio A");
    const diagnosticoId = await createDiagnosticoFinalizado(colegioId, "REGULAR");
    const { id } = await crearPlanCore(prisma, { diagnosticoId, actorUserId: null });
    const plan = await prisma.planRecuperacion.findUniqueOrThrow({ where: { id } });
    expect(plan.estado).toBe("ABIERTO");
    expect(plan.vigente).toBe(true);
  });

  it("rechaza crear plan si el diagnóstico no es REGULAR/CRITICO o no está finalizado", async () => {
    const colegioId = await createColegio("Colegio B");
    const excelente = await createDiagnosticoFinalizado(colegioId, "EXCELENTE");
    await expect(crearPlanCore(prisma, { diagnosticoId: excelente, actorUserId: null })).rejects.toThrow();

    const colegioId2 = await createColegio("Colegio B2");
    const borrador = await createDiagnosticoFinalizado(colegioId2, "REGULAR", "BORRADOR");
    await expect(crearPlanCore(prisma, { diagnosticoId: borrador, actorUserId: null })).rejects.toThrow();
  });

  it("impide planes activos duplicados para el mismo diagnóstico (índice único parcial)", async () => {
    const colegioId = await createColegio("Colegio C");
    const diagnosticoId = await createDiagnosticoFinalizado(colegioId, "CRITICO");
    await crearPlanCore(prisma, { diagnosticoId, actorUserId: null });
    await expect(crearPlanCore(prisma, { diagnosticoId, actorUserId: null })).rejects.toThrow();
  });

  it("dos creaciones concurrentes para el mismo diagnóstico → 1 ok, 1 rechazada", async () => {
    const colegioId = await createColegio("Colegio D");
    const diagnosticoId = await createDiagnosticoFinalizado(colegioId, "CRITICO");
    const results = await Promise.allSettled([
      crearPlanCore(prisma, { diagnosticoId, actorUserId: null }),
      crearPlanCore(prisma, { diagnosticoId, actorUserId: null }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect(await prisma.planRecuperacion.count({ where: { diagnosticoId, vigente: true } })).toBe(1);
  });

  it("recalcula el progreso ponderado al cambiar el avance de una tarea", async () => {
    const colegioId = await createColegio("Colegio E");
    const diagnosticoId = await createDiagnosticoFinalizado(colegioId, "REGULAR");
    const { id: planId } = await crearPlanCore(prisma, { diagnosticoId, actorUserId: null });
    const induccionId = await createInduccionConTareas();
    const { id: planInduccionId } = await agregarInduccionCore(prisma, { planId, induccionId, actorUserId: null });

    const tareas = await prisma.tareaPlan.findMany({ where: { planInduccionId, deletedAt: null }, orderBy: { orden: "asc" } });
    expect(tareas).toHaveLength(2);

    await cambiarAvanceCore(prisma, { tareaId: tareas[0].id, avance: 100, actorUserId: null });
    const ind = await prisma.planInduccion.findUniqueOrThrow({ where: { id: planInduccionId } });
    const plan = await prisma.planRecuperacion.findUniqueOrThrow({ where: { id: planId } });
    expect(Number(ind.progreso)).toBe(50); // (100*1 + 0*1)/2
    expect(Number(plan.progreso)).toBe(50); // única inducción
  });

  it("respeta la máquina de estados del plan", async () => {
    const colegioId = await createColegio("Colegio F");
    const diagnosticoId = await createDiagnosticoFinalizado(colegioId, "REGULAR");
    const { id: planId } = await crearPlanCore(prisma, { diagnosticoId, actorUserId: null });

    await cambiarEstadoCore(prisma, { planId, estado: "EN_PROGRESO", actorUserId: null });
    await cambiarEstadoCore(prisma, { planId, estado: "CERRADO", actorUserId: null });
    const cerrado = await prisma.planRecuperacion.findUniqueOrThrow({ where: { id: planId } });
    expect(cerrado.estado).toBe("CERRADO");
    expect(cerrado.vigente).toBe(false);
    expect(cerrado.cerradoAt).not.toBeNull();

    // Transición incompatible desde CERRADO.
    await expect(cambiarEstadoCore(prisma, { planId, estado: "EN_PROGRESO", actorUserId: null })).rejects.toThrow();
  });

  it("una tarea no pertenece a un plan distinto (evidencias)", async () => {
    const colegioA = await createColegio("Colegio G");
    const colegioB = await createColegio("Colegio H");
    const diagA = await createDiagnosticoFinalizado(colegioA, "REGULAR");
    const diagB = await createDiagnosticoFinalizado(colegioB, "REGULAR");
    const { id: planA } = await crearPlanCore(prisma, { diagnosticoId: diagA, actorUserId: null });
    const { id: planB } = await crearPlanCore(prisma, { diagnosticoId: diagB, actorUserId: null });
    const induccionId = await createInduccionConTareas();
    const { id: planInduccionA } = await agregarInduccionCore(prisma, { planId: planA, induccionId, actorUserId: null });
    const tareaA = await prisma.tareaPlan.findFirstOrThrow({ where: { planInduccionId: planInduccionA } });

    expect(await evidenciaRepo.tareaPerteneceAlPlan(tareaA.id, planA, prisma)).toBe(true);
    expect(await evidenciaRepo.tareaPerteneceAlPlan(tareaA.id, planB, prisma)).toBe(false);
  });

  it("la evidencia guarda solo metadatos (sin binarios en PostgreSQL)", async () => {
    const colegioId = await createColegio("Colegio I");
    const diagnosticoId = await createDiagnosticoFinalizado(colegioId, "REGULAR");
    const { id: planId } = await crearPlanCore(prisma, { diagnosticoId, actorUserId: null });
    const { id } = await evidenciaRepo.createEvidencia(prisma, {
      planId,
      tareaId: null,
      nombre: "doc.pdf",
      tipoMime: "application/pdf",
      tamanoBytes: 2048,
      storageKey: "clave-aleatoria.pdf",
      subidoPorUserId: null,
    });
    const ev = await evidenciaRepo.getById(id, prisma);
    expect(ev?.storageKey).toBe("clave-aleatoria.pdf");
    expect(ev?.tipoMime).toBe("application/pdf");
    // Solo metadatos: el registro expone storageKey/tipoMime, nunca el contenido binario.
    expect(Object.keys(ev ?? {})).not.toContain("data");
  });

  it("aislamiento: un asesor no puede crear plan en un colegio no asignado", async () => {
    const role = await prisma.role.create({ data: { code: "ASESOR", name: "Asesor", isSystem: true } });
    const user = await prisma.user.create({ data: { username: "ases1", name: "Asesor 1", passwordHash: "x", roleId: role.id, isActive: true } });
    const profile = await prisma.asesorProfile.create({ data: { userId: user.id, maxColegios: 50 } });
    const colegioId = await createColegio("No asignado");
    const diagnosticoId = await createDiagnosticoFinalizado(colegioId, "REGULAR");

    await expect(
      crearPlanCore(prisma, { diagnosticoId, actorUserId: user.id, restrictToAsesorProfileId: profile.id }),
    ).rejects.toThrow();
  });
});
