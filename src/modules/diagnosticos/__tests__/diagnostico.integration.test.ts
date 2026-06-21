import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";

// Núcleos `*Core` (sin autorización). Se corta la cadena de Auth.js.
vi.mock("@/lib/permissions", () => ({
  requirePermission: vi.fn(),
  requireUser: vi.fn(),
  requireRole: vi.fn(),
}));
import {
  crearBorradorCore,
  finalizarCore,
  guardarRespuestasCore,
} from "@/modules/diagnosticos/services/diagnostico-service";
import * as repo from "@/modules/diagnosticos/repositories/diagnostico-repository";

const suite = hasTestDb ? describe : describe.skip;

type CalSeed = { code: string; etiqueta: string; valor: number; orden: number };
const ESCALA_4: CalSeed[] = [
  { code: "AD", etiqueta: "AD", valor: 4, orden: 1 },
  { code: "A", etiqueta: "A", valor: 3, orden: 2 },
  { code: "B", etiqueta: "B", valor: 2, orden: 3 },
  { code: "C", etiqueta: "C", valor: 0, orden: 4 },
];

suite("Diagnóstico — integración con PostgreSQL", () => {
  const prisma = getTestPrisma();

  async function seedCalificaciones(items: CalSeed[]): Promise<void> {
    for (const c of items) await prisma.calificacion.create({ data: { ...c, activo: true } });
  }

  async function seedRangosEstandar(): Promise<void> {
    const rangos = [
      { code: "CRITICO", nombre: "Crítico", min: "0.00", max: "49.99", orden: 4 },
      { code: "REGULAR", nombre: "Regular", min: "50.00", max: "74.99", orden: 3 },
      { code: "BUENO", nombre: "Bueno", min: "75.00", max: "89.99", orden: 2 },
      { code: "EXCELENTE", nombre: "Excelente", min: "90.00", max: "100.00", orden: 1 },
    ];
    for (const r of rangos)
      await prisma.rangoSalud.create({
        data: { code: r.code, nombre: r.nombre, minPorcentaje: r.min, maxPorcentaje: r.max, orden: r.orden, activo: true },
      });
  }

  /** Crea un módulo con sus criterios. Devuelve nada; se usa por sus efectos. */
  async function seedModulo(code: string, nombre: string, criterios: { code: string; nombre: string; peso: number }[]) {
    const modulo = await prisma.moduloDiagnostico.create({ data: { code, nombre, orden: 1, activo: true } });
    let orden = 0;
    for (const c of criterios) {
      await prisma.criterioDiagnostico.create({
        data: { code: c.code, moduloId: modulo.id, nombre: c.nombre, peso: c.peso, orden: orden++, activo: true },
      });
    }
    return modulo.id;
  }

  async function createColegio(nombre: string): Promise<string> {
    const c = await prisma.colegio.create({ data: { nombre, activo: true } });
    return c.id;
  }

  beforeEach(async () => {
    await truncateAll();
  });

  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("crea borrador, guarda respuestas, finaliza y persiste el snapshot del resultado", async () => {
    await seedCalificaciones(ESCALA_4);
    await seedRangosEstandar();
    await seedModulo("M1", "Módulo 1", [
      { code: "C1", nombre: "Criterio 1", peso: 1 },
      { code: "C2", nombre: "Criterio 2", peso: 1 },
    ]);
    const colegioId = await createColegio("Colegio A");

    const { id } = await crearBorradorCore(prisma, { colegioId, creadoPorUserId: null });
    await guardarRespuestasCore(prisma, {
      id,
      actorUserId: null,
      respuestas: [
        { criterioCode: "C1", calificacionCode: "AD" },
        { criterioCode: "C2", calificacionCode: "AD" },
      ],
    });
    await finalizarCore(prisma, { id, finalizadoPorUserId: null });

    const diag = await prisma.diagnostico.findUniqueOrThrow({ where: { id } });
    expect(diag.estado).toBe("FINALIZADO");
    expect(Number(diag.porcentaje)).toBe(100);
    expect(diag.nivelCode).toBe("EXCELENTE");
    expect(diag.finalizadoAt).not.toBeNull();

    const detalles = await prisma.diagnosticoDetalle.findMany({ where: { diagnosticoId: id } });
    for (const d of detalles) {
      expect(d.calificacionEtiqueta).toBe("AD");
      expect(d.valorCalificacion).toBe(4);
      expect(d.aporte).not.toBeNull();
    }
    // El snapshot de rangos quedó congelado.
    expect(Array.isArray(diag.rangosSnapshot)).toBe(true);
  });

  it("calcula el porcentaje ponderado con criterios de distinto peso", async () => {
    await seedCalificaciones(ESCALA_4);
    await seedRangosEstandar();
    await seedModulo("M1", "Módulo 1", [
      { code: "C1", nombre: "Criterio 1", peso: 1 },
      { code: "C2", nombre: "Criterio 2", peso: 3 },
    ]);
    const colegioId = await createColegio("Colegio B");
    const { id } = await crearBorradorCore(prisma, { colegioId, creadoPorUserId: null });
    await guardarRespuestasCore(prisma, {
      id,
      actorUserId: null,
      respuestas: [
        { criterioCode: "C1", calificacionCode: "AD" }, // 4
        { criterioCode: "C2", calificacionCode: "C" }, // 0
      ],
    });
    await finalizarCore(prisma, { id, finalizadoPorUserId: null });
    const diag = await prisma.diagnostico.findUniqueOrThrow({ where: { id } });
    expect(Number(diag.porcentaje)).toBe(25); // (4/4*1 + 0/4*3) / 4 * 100
    expect(diag.nivelCode).toBe("CRITICO");
  });

  it("funciona con una escala cuyo máximo no es 4", async () => {
    await seedCalificaciones([
      { code: "ALTO", etiqueta: "Alto", valor: 10, orden: 1 },
      { code: "MEDIO", etiqueta: "Medio", valor: 5, orden: 2 },
      { code: "BAJO", etiqueta: "Bajo", valor: 0, orden: 3 },
    ]);
    await seedRangosEstandar();
    await seedModulo("M1", "Módulo 1", [{ code: "C1", nombre: "Criterio 1", peso: 1 }]);
    const colegioId = await createColegio("Colegio C");
    const { id } = await crearBorradorCore(prisma, { colegioId, creadoPorUserId: null });
    await guardarRespuestasCore(prisma, { id, actorUserId: null, respuestas: [{ criterioCode: "C1", calificacionCode: "MEDIO" }] });
    await finalizarCore(prisma, { id, finalizadoPorUserId: null });
    const diag = await prisma.diagnostico.findUniqueOrThrow({ where: { id } });
    expect(Number(diag.porcentaje)).toBe(50); // 5/10 * 100
  });

  it("un diagnóstico finalizado no puede editarse ni volver a finalizarse", async () => {
    await seedCalificaciones(ESCALA_4);
    await seedRangosEstandar();
    await seedModulo("M1", "Módulo 1", [{ code: "C1", nombre: "Criterio 1", peso: 1 }]);
    const colegioId = await createColegio("Colegio D");
    const { id } = await crearBorradorCore(prisma, { colegioId, creadoPorUserId: null });
    await guardarRespuestasCore(prisma, { id, actorUserId: null, respuestas: [{ criterioCode: "C1", calificacionCode: "AD" }] });
    await finalizarCore(prisma, { id, finalizadoPorUserId: null });

    await expect(
      guardarRespuestasCore(prisma, { id, actorUserId: null, respuestas: [{ criterioCode: "C1", calificacionCode: "B" }] }),
    ).rejects.toThrow();
    await expect(finalizarCore(prisma, { id, finalizadoPorUserId: null })).rejects.toThrow();
  });

  it("cambiar los catálogos después de crear el borrador no altera su snapshot", async () => {
    await seedCalificaciones(ESCALA_4);
    await seedRangosEstandar();
    await seedModulo("M1", "Módulo 1", [{ code: "C1", nombre: "Criterio 1", peso: 1 }]);
    const colegioId = await createColegio("Colegio E");
    const { id } = await crearBorradorCore(prisma, { colegioId, creadoPorUserId: null });
    await guardarRespuestasCore(prisma, { id, actorUserId: null, respuestas: [{ criterioCode: "C1", calificacionCode: "AD" }] });

    // Cambia el valor de AD en el catálogo y elimina el criterio.
    await prisma.calificacion.updateMany({ where: { code: "AD" }, data: { valor: 1 } });
    await prisma.criterioDiagnostico.updateMany({ where: { code: "C1" }, data: { deletedAt: new Date(), activo: false } });

    await finalizarCore(prisma, { id, finalizadoPorUserId: null });
    const diag = await prisma.diagnostico.findUniqueOrThrow({ where: { id } });
    // Usa el snapshot congelado (AD=4, valorMax=4) → 100%, ignorando el catálogo cambiado.
    expect(Number(diag.porcentaje)).toBe(100);
  });

  it("rechaza finalizar un diagnóstico incompleto", async () => {
    await seedCalificaciones(ESCALA_4);
    await seedRangosEstandar();
    await seedModulo("M1", "Módulo 1", [
      { code: "C1", nombre: "Criterio 1", peso: 1 },
      { code: "C2", nombre: "Criterio 2", peso: 1 },
    ]);
    const colegioId = await createColegio("Colegio F");
    const { id } = await crearBorradorCore(prisma, { colegioId, creadoPorUserId: null });
    await guardarRespuestasCore(prisma, { id, actorUserId: null, respuestas: [{ criterioCode: "C1", calificacionCode: "AD" }] });
    await expect(finalizarCore(prisma, { id, finalizadoPorUserId: null })).rejects.toThrow();
  });

  it("dos finalizaciones concurrentes del mismo borrador → 1 ok, 1 rechazada", async () => {
    await seedCalificaciones(ESCALA_4);
    await seedRangosEstandar();
    await seedModulo("M1", "Módulo 1", [{ code: "C1", nombre: "Criterio 1", peso: 1 }]);
    const colegioId = await createColegio("Colegio G");
    const { id } = await crearBorradorCore(prisma, { colegioId, creadoPorUserId: null });
    await guardarRespuestasCore(prisma, { id, actorUserId: null, respuestas: [{ criterioCode: "C1", calificacionCode: "AD" }] });

    const results = await Promise.allSettled([
      finalizarCore(prisma, { id, finalizadoPorUserId: null }),
      finalizarCore(prisma, { id, finalizadoPorUserId: null }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
  });

  it("aislamiento: un asesor solo puede diagnosticar colegios asignados", async () => {
    await seedCalificaciones(ESCALA_4);
    await seedRangosEstandar();
    await seedModulo("M1", "Módulo 1", [{ code: "C1", nombre: "Criterio 1", peso: 1 }]);

    const role = await prisma.role.create({ data: { code: "ASESOR", name: "Asesor", isSystem: true } });
    const user = await prisma.user.create({ data: { username: "ases1", name: "Asesor 1", passwordHash: "x", roleId: role.id, isActive: true } });
    const profile = await prisma.asesorProfile.create({ data: { userId: user.id, maxColegios: 50 } });
    const asignado = await createColegio("Asignado");
    const noAsignado = await createColegio("No asignado");
    await prisma.asignacionColegio.create({ data: { asesorProfileId: profile.id, colegioId: asignado, activo: true } });

    await expect(
      crearBorradorCore(prisma, { colegioId: noAsignado, creadoPorUserId: user.id, restrictToAsesorProfileId: profile.id }),
    ).rejects.toThrow();

    const { id } = await crearBorradorCore(prisma, {
      colegioId: asignado,
      creadoPorUserId: user.id,
      restrictToAsesorProfileId: profile.id,
    });
    expect(id).toBeTruthy();
    // El repositorio también restringe la lectura por colegio asignado.
    expect(await repo.getById(id, prisma, { restrictToAsesorProfileId: profile.id })).not.toBeNull();
  });
});
