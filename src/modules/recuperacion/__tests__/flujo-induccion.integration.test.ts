import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";
import { getFlujoPorInducciones } from "@/modules/recuperacion/repositories/flujo-induccion-repository";

const suite = hasTestDb ? describe : describe.skip;
const AHORA = new Date("2026-06-24T12:00:00Z");

suite("Flujo de inducción (repositorio) — siguiente acción desde datos reales", () => {
  const prisma = getTestPrisma();

  async function induccion(progreso = 0): Promise<{ colegioId: string; indId: string }> {
    const colegio = await prisma.colegio.create({ data: { nombre: `C-${Math.random()}`, activo: true } });
    const diag = await prisma.diagnostico.create({ data: { colegioId: colegio.id, estado: "FINALIZADO", escalaSnapshot: [], valorMaximoEscala: 4, finalizadoAt: new Date() } });
    const plan = await prisma.planRecuperacion.create({ data: { colegioId: colegio.id, diagnosticoId: diag.id, estado: "EN_PROGRESO", vigente: true } });
    const ind = await prisma.planInduccion.create({ data: { planId: plan.id, code: "WEB", nombre: "Web", progreso } });
    return { colegioId: colegio.id, indId: ind.id };
  }
  async function reunionLink(colegioId: string, indId: string, estado: "PROGRAMADA" | "CONFIRMADA" | "REALIZADA" | "CANCELADA") {
    const r = await prisma.reunion.create({ data: { colegioId, fecha: AHORA, asunto: "x", estado } });
    await prisma.reunionInduccion.create({ data: { reunionId: r.id, planInduccionId: indId } });
    return r.id;
  }

  beforeEach(async () => {
    await truncateAll();
  });
  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("avanza la siguiente acción según el estado real del flujo", async () => {
    const { colegioId, indId } = await induccion(0);
    const flujo = (m: Map<string, { siguiente: string; etapa: string }>) => m.get(indId)!;

    expect(flujo(await getFlujoPorInducciones([indId], AHORA, prisma)).siguiente).toBe("AGENDAR_REUNION");

    const reunionId = await reunionLink(colegioId, indId, "PROGRAMADA");
    expect(flujo(await getFlujoPorInducciones([indId], AHORA, prisma)).siguiente).toBe("CONFIRMAR_O_REPROGRAMAR");

    await prisma.reunion.update({ where: { id: reunionId }, data: { estado: "CONFIRMADA" } });
    expect(flujo(await getFlujoPorInducciones([indId], AHORA, prisma)).siguiente).toBe("REGISTRAR_REALIZACION");

    await prisma.reunion.update({ where: { id: reunionId }, data: { estado: "REALIZADA" } });
    expect(flujo(await getFlujoPorInducciones([indId], AHORA, prisma)).siguiente).toBe("COMPLETAR_REPORTE");

    await prisma.reporteInduccion.create({ data: { planInduccionId: indId, proximaAccion: "x", estado: "CERRADO", reunionId } });
    expect(flujo(await getFlujoPorInducciones([indId], AHORA, prisma)).etapa).toBe("TAREAS_PENDIENTES");

    await prisma.planInduccion.update({ where: { id: indId }, data: { progreso: 100 } });
    expect(flujo(await getFlujoPorInducciones([indId], AHORA, prisma)).etapa).toBe("COMPLETADA");
  });

  it("una inducción de otro colegio no contamina el flujo (aislamiento por vínculo)", async () => {
    const a = await induccion(0);
    const b = await induccion(0);
    await reunionLink(a.colegioId, a.indId, "PROGRAMADA");
    const m = await getFlujoPorInducciones([a.indId, b.indId], AHORA, prisma);
    expect(m.get(a.indId)!.siguiente).toBe("CONFIRMAR_O_REPROGRAMAR");
    expect(m.get(b.indId)!.siguiente).toBe("AGENDAR_REUNION"); // sin actividad
  });
});
