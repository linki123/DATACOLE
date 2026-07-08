import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";
vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn(async () => ({ id: "jefe", name: "Jefe", role: { code: "JEFE_SISTEMAS", permissions: [] } })), requireUser: vi.fn(), requireRole: vi.fn() }));
vi.mock("@/lib/prisma", async () => {
  const { getTestPrisma } = await import("@/test/integration-db");
  return { prisma: getTestPrisma() };
});
import { ajustarNotaManual, evaluarColegioCore } from "@/modules/diagnosticos/services/evolucion-service";

const suite = hasTestDb ? describe : describe.skip;
const ESCALA = [{ code: "AD", valor: 4 }, { code: "A", valor: 3 }, { code: "B", valor: 2 }, { code: "C", valor: 0 }];
const RANGOS = [{ code: "CRITICO", nombre: "Crítico", min: 0, max: 49.99 }, { code: "REGULAR", nombre: "Regular", min: 50, max: 74.99 }, { code: "BUENO", nombre: "Bueno", min: 75, max: 89.99 }, { code: "EXCELENTE", nombre: "Excelente", min: 90, max: 100 }];

suite("Evolución automática del diagnóstico", () => {
  const prisma = getTestPrisma();

  async function escenario(criterioCode = "OTROS_PAGOS") {
    const colegio = await prisma.colegio.create({ data: { nombre: `C-${Math.random()}`, activo: true } });
    const modulo = await prisma.moduloDiagnostico.create({ data: { code: `FIN-${Math.random()}`, nombre: "Finanzas", activo: true } });
    const criterio = await prisma.criterioDiagnostico.create({ data: { code: `${criterioCode}-${Math.random()}`, moduloId: modulo.id, nombre: "Otros pagos", peso: 1 } });
    const induccion = await prisma.induccion.create({ data: { code: `IND-${Math.random()}`, nombre: "Pagos", activo: true } });
    const diag = await prisma.diagnostico.create({
      data: {
        colegioId: colegio.id, estado: "FINALIZADO", escalaSnapshot: ESCALA, valorMaximoEscala: 4, rangosSnapshot: RANGOS, puntajeObtenido: 0, puntajeMaximo: 4, porcentaje: 0, nivelCode: "CRITICO", nivelNombre: "Crítico", finalizadoAt: new Date(),
        detalles: { create: [{ criterioCode: criterio.code, criterioNombre: "Otros pagos", moduloCode: modulo.code, moduloNombre: "Finanzas", pesoCriterio: 1, orden: 1, calificacionCode: "C", valorCalificacion: 0 }] },
      },
    });
    const plan = await prisma.planRecuperacion.create({ data: { colegioId: colegio.id, diagnosticoId: diag.id, estado: "EN_PROGRESO", vigente: true } });
    const pi = await prisma.planInduccion.create({ data: { planId: plan.id, induccionId: induccion.id, code: induccion.code, nombre: "Pagos", progreso: 0 } });
    const vinculo = await prisma.criterioInduccionVinculo.create({ data: { criterioId: criterio.id, induccionId: induccion.id, activo: true } });
    await prisma.criterioEvolucionRegla.createMany({ data: [
      { vinculoId: vinculo.id, notaCode: "B", requiereTareaIniciada: true },
      { vinculoId: vinculo.id, notaCode: "A", requiereTareaIniciada: true, requiereReunionRealizada: true },
      { vinculoId: vinculo.id, notaCode: "AD", requiereTareaIniciada: true, requiereTareaCompleta: true, requiereReunionRealizada: true, requiereReporteCompleto: true, requiereEvidencia: true },
    ] });
    return { colegioId: colegio.id, criterioCode: criterio.code, induccionId: induccion.id, planInduccionId: pi.id, diagId: diag.id };
  }
  async function nota(colegioId: string, criterioCode: string) {
    const v = await prisma.diagnosticoVigente.findUnique({ where: { colegioId }, include: { detalles: true } });
    return v?.detalles.find((d) => d.criterioCode === criterioCode) ?? null;
  }
  async function reunionRealizada(colegioId: string, planInduccionId: string) {
    const r = await prisma.reunion.create({ data: { colegioId, fecha: new Date(), asunto: "x", estado: "REALIZADA", resultado: "ok" } });
    await prisma.reunionInduccion.create({ data: { reunionId: r.id, planInduccionId } });
  }

  beforeEach(async () => {
    await truncateAll();
    const role = await prisma.role.create({ data: { code: "R_JEFE", name: "Jefe", isSystem: false } });
    await prisma.user.create({ data: { id: "jefe", username: "jefe", name: "Jefe", passwordHash: "x", roleId: role.id, isActive: true } });
  });
  afterAll(async () => { await disconnectTestPrisma(); });

  it("sin avance permanece C; tarea iniciada → B; reunión → A; completo → AD (idempotente)", async () => {
    const e = await escenario();
    await evaluarColegioCore(prisma, e.colegioId);
    expect((await nota(e.colegioId, e.criterioCode))!.notaVigenteCode).toBe("C");

    await prisma.planInduccion.update({ where: { id: e.planInduccionId }, data: { progreso: 50 } });
    await evaluarColegioCore(prisma, e.colegioId);
    expect((await nota(e.colegioId, e.criterioCode))!.notaVigenteCode).toBe("B");

    await reunionRealizada(e.colegioId, e.planInduccionId);
    await evaluarColegioCore(prisma, e.colegioId);
    expect((await nota(e.colegioId, e.criterioCode))!.notaVigenteCode).toBe("A");

    await prisma.planInduccion.update({ where: { id: e.planInduccionId }, data: { progreso: 100 } });
    await prisma.reporteInduccion.create({ data: { planInduccionId: e.planInduccionId, proximaAccion: "x", estado: "CERRADO", capturaUrl: "https://x/c.png", acuerdosCierre: "ok" } });
    await evaluarColegioCore(prisma, e.colegioId);
    const adNota = await nota(e.colegioId, e.criterioCode);
    expect(adNota!.notaVigenteCode).toBe("AD");
    expect(adNota!.origen).toBe("AUTOMATICO");

    // Idempotente: re-evaluar no añade logs.
    const logsAntes = await prisma.diagnosticoEvolucionLog.count();
    await evaluarColegioCore(prisma, e.colegioId);
    expect(await prisma.diagnosticoEvolucionLog.count()).toBe(logsAntes);

    // Recalculo de porcentaje/nivel (1 criterio AD → 100% → EXCELENTE).
    const v = await prisma.diagnosticoVigente.findUnique({ where: { colegioId: e.colegioId } });
    expect(Number(v!.porcentaje)).toBe(100);
    expect(v!.nivelCode).toBe("EXCELENTE");

    // El diagnóstico HISTÓRICO no se modifica.
    const det = await prisma.diagnosticoDetalle.findFirst({ where: { diagnosticoId: e.diagId } });
    expect(det!.calificacionCode).toBe("C");
  });

  it("retirar evidencia genera REVISION_REQUERIDA, no degrada", async () => {
    const e = await escenario();
    await prisma.planInduccion.update({ where: { id: e.planInduccionId }, data: { progreso: 100 } });
    await reunionRealizada(e.colegioId, e.planInduccionId);
    const rep = await prisma.reporteInduccion.create({ data: { planInduccionId: e.planInduccionId, proximaAccion: "x", estado: "CERRADO", capturaUrl: "https://x/c.png", acuerdosCierre: "ok" } });
    await evaluarColegioCore(prisma, e.colegioId);
    expect((await nota(e.colegioId, e.criterioCode))!.notaVigenteCode).toBe("AD");

    await prisma.reporteInduccion.update({ where: { id: rep.id }, data: { deletedAt: new Date() } }); // retira evidencia/reporte
    await evaluarColegioCore(prisma, e.colegioId);
    const n = await nota(e.colegioId, e.criterioCode);
    expect(n!.notaVigenteCode).toBe("AD"); // NO baja
    expect(n!.estado).toBe("REVISION_REQUERIDA");
  });

  it("no modifica otro colegio sin diagnóstico vigente", async () => {
    const e = await escenario();
    const otro = await prisma.colegio.create({ data: { nombre: "Otro", activo: true } });
    await evaluarColegioCore(prisma, e.colegioId);
    expect(await prisma.diagnosticoVigente.findUnique({ where: { colegioId: otro.id } })).toBeNull();
  });

  it("configuración duplicada (criterio+inducción) es rechazada", async () => {
    const e = await escenario();
    const crit = await prisma.criterioDiagnostico.findFirst({ where: { code: e.criterioCode } });
    await expect(prisma.criterioInduccionVinculo.create({ data: { criterioId: crit!.id, induccionId: e.induccionId } })).rejects.toThrow();
  });

  it("ajuste MANUAL cambia la nota, registra log y marca origen MANUAL", async () => {
    const e = await escenario();
    await evaluarColegioCore(prisma, e.colegioId); // siembra vigente (C)
    await ajustarNotaManual({ colegioId: e.colegioId, criterioCode: e.criterioCode, notaCode: "A", motivo: "Validación administrativa" });
    const n = await nota(e.colegioId, e.criterioCode);
    expect(n!.notaVigenteCode).toBe("A");
    expect(n!.origen).toBe("MANUAL");
    const v = await prisma.diagnosticoVigente.findUnique({ where: { colegioId: e.colegioId }, select: { id: true } });
    expect(await prisma.diagnosticoEvolucionLog.count({ where: { vigenteId: v!.id, origenAutomatico: false } })).toBe(1);
  });
});
