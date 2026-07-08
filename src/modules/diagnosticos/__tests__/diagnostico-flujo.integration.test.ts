import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";
vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn(), requireUser: vi.fn(), requireRole: vi.fn() }));
import { crearBorradorCore } from "@/modules/diagnosticos/services/diagnostico-service";

const suite = hasTestDb ? describe : describe.skip;
const ESCALA = [{ code: "AD", etiqueta: "AD", valor: 4, orden: 1 }, { code: "A", etiqueta: "A", valor: 3, orden: 2 }, { code: "B", etiqueta: "B", valor: 2, orden: 3 }, { code: "C", etiqueta: "C", valor: 0, orden: 4 }];

suite("Corrección del flujo de creación de diagnósticos", () => {
  const prisma = getTestPrisma();

  // Catálogo activo: escala + módulo + criterios.
  async function catalogo(criterios: { code: string; nombre: string }[]) {
    for (const c of ESCALA) await prisma.calificacion.create({ data: { code: c.code, etiqueta: c.etiqueta, valor: c.valor, orden: c.orden, activo: true } });
    const modulo = await prisma.moduloDiagnostico.create({ data: { code: "FIN", nombre: "Finanzas", activo: true, orden: 1 } });
    const ids: Record<string, string> = {};
    let orden = 0;
    for (const c of criterios) ids[c.code] = (await prisma.criterioDiagnostico.create({ data: { code: c.code, moduloId: modulo.id, nombre: c.nombre, peso: 1, orden: orden++, activo: true } })).id;
    return { moduloId: modulo.id, criterioIds: ids };
  }
  async function diagnosticoFinalizado(colegioId: string, notas: Record<string, string>, finalizadoAt: Date = new Date()) {
    return prisma.diagnostico.create({
      data: {
        colegioId, estado: "FINALIZADO", escalaSnapshot: ESCALA, valorMaximoEscala: 4, porcentaje: 50, nivelCode: "REGULAR", nivelNombre: "Regular", finalizadoAt,
        detalles: { create: Object.entries(notas).map(([code, cal], i) => ({ criterioCode: code, criterioNombre: code, moduloCode: "FIN", moduloNombre: "Finanzas", orden: i, pesoCriterio: 1, calificacionCode: cal, valorCalificacion: ESCALA.find((e) => e.code === cal)!.valor })) },
      },
    });
  }
  async function detallesDe(diagId: string) {
    const d = await prisma.diagnostico.findUnique({ where: { id: diagId }, include: { detalles: true } });
    return new Map((d?.detalles ?? []).map((x) => [x.criterioCode, x.calificacionCode]));
  }

  beforeEach(async () => { await truncateAll(); });
  afterAll(async () => { await disconnectTestPrisma(); });

  it("el nuevo borrador precarga las notas del último diagnóstico; el anterior queda intacto; criterios sin cambios también se guardan", async () => {
    const colegio = await prisma.colegio.create({ data: { nombre: "C1", activo: true } });
    await catalogo([{ code: "PAGOS", nombre: "Otros pagos" }, { code: "FACT", nombre: "Facturación" }]);
    const anterior = await diagnosticoFinalizado(colegio.id, { PAGOS: "C", FACT: "B" });

    const nuevo = await crearBorradorCore(prisma, { colegioId: colegio.id, creadoPorUserId: null });
    const detalles = await detallesDe(nuevo.id);
    expect(detalles.get("PAGOS")).toBe("C"); // precargado
    expect(detalles.get("FACT")).toBe("B");
    expect(detalles.size).toBe(2); // todos los criterios presentes en el snapshot

    // El anterior NO se modifica + relación al base.
    expect(await detallesDe(anterior.id)).toEqual(new Map([["PAGOS", "C"], ["FACT", "B"]]));
    expect((await prisma.diagnostico.findUnique({ where: { id: nuevo.id } }))!.diagnosticoAnteriorId).toBe(anterior.id);
  });

  it("usa el estado vigente (evolución) como valor sugerido por encima del anterior", async () => {
    const colegio = await prisma.colegio.create({ data: { nombre: "C2", activo: true } });
    await catalogo([{ code: "PAGOS", nombre: "Otros pagos" }]);
    await diagnosticoFinalizado(colegio.id, { PAGOS: "C" });
    // Vigente elevó PAGOS a AD por inducciones.
    const vig = await prisma.diagnosticoVigente.create({ data: { colegioId: colegio.id, diagnosticoOrigenId: "x", escalaSnapshot: ESCALA, valorMaximoEscala: 4 } });
    await prisma.diagnosticoVigenteDetalle.create({ data: { vigenteId: vig.id, criterioCode: "PAGOS", criterioNombre: "Otros pagos", moduloCode: "FIN", moduloNombre: "Finanzas", notaInicialCode: "C", notaVigenteCode: "AD", valorVigente: 4, origen: "AUTOMATICO" } });

    const nuevo = await crearBorradorCore(prisma, { colegioId: colegio.id, creadoPorUserId: null });
    expect((await detallesDe(nuevo.id)).get("PAGOS")).toBe("AD"); // sugerido = vigente
  });

  it("primer diagnóstico (sin anterior) abre con criterios SIN_EVALUAR y sin base", async () => {
    const colegio = await prisma.colegio.create({ data: { nombre: "C3", activo: true } });
    await catalogo([{ code: "PAGOS", nombre: "Otros pagos" }]);
    const nuevo = await crearBorradorCore(prisma, { colegioId: colegio.id, creadoPorUserId: null });
    expect((await detallesDe(nuevo.id)).get("PAGOS")).toBeNull(); // SIN_EVALUAR
    expect((await prisma.diagnostico.findUnique({ where: { id: nuevo.id } }))!.diagnosticoAnteriorId).toBeNull();
  });

  it("un criterio nuevo (no estaba en el anterior) aparece SIN_EVALUAR; uno desactivado conserva el histórico y no se copia", async () => {
    const colegio = await prisma.colegio.create({ data: { nombre: "C4", activo: true } });
    const { criterioIds } = await catalogo([{ code: "PAGOS", nombre: "Otros pagos" }, { code: "OLD", nombre: "Antiguo" }]);
    const anterior = await diagnosticoFinalizado(colegio.id, { PAGOS: "B", OLD: "A" });
    // Desactiva OLD y agrega NUEVO activo.
    await prisma.criterioDiagnostico.update({ where: { id: criterioIds.OLD }, data: { activo: false } });
    await prisma.criterioDiagnostico.create({ data: { code: "NUEVO", moduloId: (await prisma.moduloDiagnostico.findFirst())!.id, nombre: "Nuevo", peso: 1, orden: 5, activo: true } });

    const nuevo = await crearBorradorCore(prisma, { colegioId: colegio.id, creadoPorUserId: null });
    const det = await detallesDe(nuevo.id);
    expect(det.get("PAGOS")).toBe("B"); // precargado
    expect(det.get("NUEVO")).toBeNull(); // criterio nuevo → SIN_EVALUAR
    expect(det.has("OLD")).toBe(false); // desactivado NO se copia al nuevo
    expect((await detallesDe(anterior.id)).get("OLD")).toBe("A"); // histórico conserva OLD
  });

  it("la tercera revisión copia la SEGUNDA finalizada (la más reciente) y la enlaza como base", async () => {
    const colegio = await prisma.colegio.create({ data: { nombre: "C5", activo: true } });
    await catalogo([{ code: "PAGOS", nombre: "Otros pagos" }, { code: "FACT", nombre: "Facturación" }]);
    await diagnosticoFinalizado(colegio.id, { PAGOS: "C", FACT: "B" }, new Date("2026-01-01"));
    const rev2 = await diagnosticoFinalizado(colegio.id, { PAGOS: "AD", FACT: "A" }, new Date("2026-02-01"));

    const draft3 = await crearBorradorCore(prisma, { colegioId: colegio.id, creadoPorUserId: null });
    const det = await detallesDe(draft3.id);
    expect(det.get("PAGOS")).toBe("AD"); // copia la segunda, no la primera
    expect(det.get("FACT")).toBe("A");
    expect((await prisma.diagnostico.findUnique({ where: { id: draft3.id } }))!.diagnosticoAnteriorId).toBe(rev2.id);
  });

  it("una segunda creación de borrador para el mismo colegio se rechaza (doble clic no duplica)", async () => {
    const colegio = await prisma.colegio.create({ data: { nombre: "C6", activo: true } });
    await catalogo([{ code: "PAGOS", nombre: "Otros pagos" }]);
    await crearBorradorCore(prisma, { colegioId: colegio.id, creadoPorUserId: null });
    await expect(crearBorradorCore(prisma, { colegioId: colegio.id, creadoPorUserId: null })).rejects.toThrow();
    expect(await prisma.diagnostico.count({ where: { colegioId: colegio.id, estado: "BORRADOR" } })).toBe(1);
  });

  it("no mezcla diagnósticos de otros colegios", async () => {
    const c1 = await prisma.colegio.create({ data: { nombre: "X1", activo: true } });
    const c2 = await prisma.colegio.create({ data: { nombre: "X2", activo: true } });
    await catalogo([{ code: "PAGOS", nombre: "Otros pagos" }]);
    await diagnosticoFinalizado(c1.id, { PAGOS: "AD" });
    const nuevo = await crearBorradorCore(prisma, { colegioId: c2.id, creadoPorUserId: null });
    expect((await detallesDe(nuevo.id)).get("PAGOS")).toBeNull(); // c2 no hereda de c1
    expect((await prisma.diagnostico.findUnique({ where: { id: nuevo.id } }))!.diagnosticoAnteriorId).toBeNull();
  });
});
