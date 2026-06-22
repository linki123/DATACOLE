import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";
import * as repo from "@/modules/dashboard/repositories/dashboard-repository";
import * as p360 from "@/modules/dashboard/repositories/perfil360-repository";

const suite = hasTestDb ? describe : describe.skip;
const GLOBAL = { global: true, colegioIds: null as string[] | null };

suite("Dashboard BI / 360 — integración (repositorio)", () => {
  const prisma = getTestPrisma();

  async function colegio(nombre: string): Promise<string> {
    return (await prisma.colegio.create({ data: { nombre, activo: true } })).id;
  }
  async function diagFinalizado(colegioId: string, nivelCode: string, finalizadoAt: Date): Promise<string> {
    return (await prisma.diagnostico.create({ data: { colegioId, estado: "FINALIZADO", escalaSnapshot: [], valorMaximoEscala: 4, nivelCode, nivelNombre: nivelCode, porcentaje: 50, finalizadoAt } })).id;
  }
  async function ticket(colegioId: string, data: { estado?: string; fechaLimite: Date; fechaResolucion?: Date | null; fechaLimitePrimeraRespuesta?: Date | null; fechaPrimeraRespuesta?: Date | null }) {
    return prisma.ticket.create({
      data: {
        colegioId,
        asunto: "T",
        estado: (data.estado ?? "RESUELTO") as "RESUELTO",
        fechaLimite: data.fechaLimite,
        fechaResolucion: data.fechaResolucion ?? null,
        fechaLimitePrimeraRespuesta: data.fechaLimitePrimeraRespuesta ?? null,
        fechaPrimeraRespuesta: data.fechaPrimeraRespuesta ?? null,
        slaSnapshot: { policyCode: "X", resolucionHoras: 24, proximoAVencerHoras: 4, primeraRespuestaHoras: 8, prioridadCode: null, categoriaCode: null, fechaBaseISO: new Date().toISOString() },
      },
    });
  }

  beforeEach(async () => {
    await truncateAll();
  });
  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("distribución usa el ÚLTIMO diagnóstico finalizado por colegio y respeta el alcance", async () => {
    const c1 = await colegio("C1");
    const c2 = await colegio("C2");
    await diagFinalizado(c1, "REGULAR", new Date("2026-01-01T00:00:00Z"));
    await diagFinalizado(c1, "EXCELENTE", new Date("2026-03-01T00:00:00Z")); // más reciente → cuenta este
    await diagFinalizado(c2, "CRITICO", new Date("2026-02-01T00:00:00Z"));

    const global = await repo.distribucionUltimoNivel(prisma, GLOBAL, null);
    const map = new Map(global.map((d) => [d.etiqueta, d.total]));
    expect(map.get("EXCELENTE")).toBe(1);
    expect(map.get("CRITICO")).toBe(1);
    expect(map.get("REGULAR")).toBeUndefined(); // no es el último de C1

    const soloC1 = await repo.distribucionUltimoNivel(prisma, { global: false, colegioIds: [c1] }, null);
    expect(soloC1).toEqual([{ etiqueta: "EXCELENTE", total: 1 }]);
  });

  it("SLA agregado: cumplimiento de resolución y exclusión de cancelados", async () => {
    const c1 = await colegio("C1");
    const limite = new Date("2026-05-02T00:00:00Z");
    await ticket(c1, { fechaLimite: limite, fechaResolucion: new Date("2026-05-01T00:00:00Z") }); // a tiempo
    await ticket(c1, { fechaLimite: limite, fechaResolucion: new Date("2026-05-03T00:00:00Z") }); // tarde
    await ticket(c1, { estado: "CANCELADO", fechaLimite: limite, fechaResolucion: new Date("2026-05-01T00:00:00Z") }); // excluido

    const sla = await repo.slaAgregado(prisma, GLOBAL, null, null);
    expect(sla.resTotal).toBe(2);
    expect(sla.resCumplidos).toBe(1);
    expect(sla.resAvgHoras).not.toBeNull();
  });

  it("resolverColegioIds: los filtros no amplían el alcance restringido", async () => {
    const c1 = await colegio("C1");
    const c2 = await colegio("C2");
    // base restringida a c1; filtrar por c2 (fuera del alcance) → vacío.
    expect(await repo.resolverColegioIds(prisma, { baseIds: [c1], colegioId: c2 })).toEqual([]);
    // base con ambos, sin filtro → ambos.
    expect((await repo.resolverColegioIds(prisma, { baseIds: [c1, c2] })).sort()).toEqual([c1, c2].sort());
  });

  it("colegios sin diagnóstico y alcance vacío → ceros", async () => {
    const c1 = await colegio("C1");
    await colegio("C2");
    await diagFinalizado(c1, "BUENO", new Date());
    expect(await repo.colegiosSinDiagnostico(prisma, GLOBAL)).toBe(1); // C2 sin diagnóstico
    expect(await repo.colegiosActivos(prisma, { global: false, colegioIds: [] })).toBe(0); // alcance vacío
  });

  it("perfil 360: último diagnóstico, plan activo, tickets y alertas (resumen acotado)", async () => {
    const c1 = await colegio("C1");
    await diagFinalizado(c1, "REGULAR", new Date("2026-01-01T00:00:00Z"));
    await diagFinalizado(c1, "CRITICO", new Date("2026-04-01T00:00:00Z"));
    await prisma.planRecuperacion.create({ data: { colegioId: c1, diagnosticoId: (await prisma.diagnostico.findFirstOrThrow({ where: { colegioId: c1 } })).id, estado: "EN_PROGRESO", progreso: 40 } });
    await ticket(c1, { estado: "EN_PROGRESO", fechaLimite: new Date(Date.now() - 3_600_000), fechaResolucion: null }); // vencido

    const ultimo = await p360.ultimoDiagnostico(c1, prisma);
    expect(ultimo?.nivelCode).toBe("CRITICO");
    expect(await p360.historialDiagnosticosCount(c1, prisma)).toBe(2);
    const plan = await p360.planActivo(c1, prisma);
    expect(plan?.estado).toBe("EN_PROGRESO");
    const t = await p360.ticketsResumen(c1, new Date(), prisma);
    expect(t.abiertos).toBe(1);
    expect(t.vencidos).toBe(1);
    expect(await p360.alertasActivasCount(c1, prisma)).toBe(0);
  });
});
