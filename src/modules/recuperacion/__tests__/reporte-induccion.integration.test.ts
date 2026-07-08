import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";

vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn(), requireUser: vi.fn(), requireRole: vi.fn() }));
import { registrarReporteCore } from "@/modules/recuperacion/services/reporte-induccion-service";
import * as reporteRepo from "@/modules/recuperacion/repositories/reporte-induccion-repository";
import * as planRepo from "@/modules/recuperacion/repositories/plan-repository";

const suite = hasTestDb ? describe : describe.skip;
const SORT = { field: "colegio" as const, dir: "asc" as const };

// El responsable lo fija el servidor desde el asesor activo; el cliente solo aporta el resto.
const minimo = {
  registroHelpdesk: "HD-1",
  capturaUrl: "https://x/captura.png",
  acuerdosCierre: "Acuerdos",
  proximaAccion: "Seguimiento",
  proximaFecha: "2026-07-01",
};

suite("Reporte de inducción — integración", () => {
  const prisma = getTestPrisma();

  /** Crea un colegio con plan + inducciones y, por defecto, un asesor con asignación activa. */
  async function planConInducciones(
    nombreColegio: string,
    codes: { code: string; progreso?: number; criterios?: boolean[] }[],
    opts?: { conAsesor?: boolean },
  ): Promise<{ colegioId: string; planId: string; ids: Record<string, string>; asesorUserId: string | null }> {
    const colegio = await prisma.colegio.create({ data: { nombre: nombreColegio, activo: true } });
    const plan = await prisma.planRecuperacion.create({ data: { colegioId: colegio.id, diagnosticoId: null, estado: "EN_PROGRESO", vigente: true, progreso: 0 } });
    let asesorUserId: string | null = null;
    if (opts?.conAsesor !== false) {
      // Identificadores derivados del id del colegio (cuid) → únicos aunque se repitan corridas.
      const u = `ases-${colegio.id}`;
      const role = await prisma.role.create({ data: { code: `R-${u}`, name: `Asesor ${u}`, isSystem: true } });
      const user = await prisma.user.create({ data: { username: u, name: u, passwordHash: "x", roleId: role.id, isActive: true } });
      const profile = await prisma.asesorProfile.create({ data: { userId: user.id, maxColegios: 50 } });
      await prisma.asignacionColegio.create({ data: { asesorProfileId: profile.id, colegioId: colegio.id, activo: true } });
      asesorUserId = user.id;
    }
    const ids: Record<string, string> = {};
    for (const c of codes) {
      const pi = await prisma.planInduccion.create({ data: { planId: plan.id, code: c.code, nombre: `Ind ${c.code}`, progreso: c.progreso ?? 0 } });
      for (const completado of c.criterios ?? []) {
        await prisma.tareaPlan.create({ data: { planInduccionId: pi.id, titulo: "crit", completado } });
      }
      ids[c.code] = pi.id;
    }
    return { colegioId: colegio.id, planId: plan.id, ids, asesorUserId };
  }

  beforeEach(async () => {
    await truncateAll();
  });
  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("cada inducción conserva su propio reporte; no se mezclan entre inducciones", async () => {
    const { ids } = await planConInducciones("C1", [{ code: "WEB" }, { code: "PENSIONES" }]);
    await registrarReporteCore(prisma, { planInduccionId: ids["WEB"], proximaAccion: "Revisar web", proximaFecha: "2026-07-01", creadoPorUserId: null });
    expect(await reporteRepo.listReportes(ids["WEB"], prisma)).toHaveLength(1);
    expect(await reporteRepo.listReportes(ids["PENSIONES"], prisma)).toHaveLength(0);
  });

  it("los reportes de distintos colegios no se mezclan", async () => {
    const a = await planConInducciones("Colegio A", [{ code: "WEB" }]);
    const b = await planConInducciones("Colegio B", [{ code: "WEB" }]);
    await registrarReporteCore(prisma, { planInduccionId: a.ids["WEB"], proximaAccion: "x", proximaFecha: "2026-07-01", creadoPorUserId: null });
    expect(await reporteRepo.listReportes(a.ids["WEB"], prisma)).toHaveLength(1);
    expect(await reporteRepo.listReportes(b.ids["WEB"], prisma)).toHaveLength(0);
  });

  it("historial: admite varios reportes por inducción (más reciente primero, sin sobrescribir)", async () => {
    const { ids } = await planConInducciones("C1", [{ code: "WEB" }]);
    await registrarReporteCore(prisma, { planInduccionId: ids["WEB"], proximaAccion: "Primero", proximaFecha: "2026-07-01", creadoPorUserId: null });
    await registrarReporteCore(prisma, { planInduccionId: ids["WEB"], proximaAccion: "Segundo", proximaFecha: "2026-07-02", creadoPorUserId: null });
    const hist = await reporteRepo.listReportes(ids["WEB"], prisma);
    expect(hist).toHaveLength(2);
    expect(hist[0].proximaAccion).toBe("Segundo"); // más reciente primero
  });

  it("cerrar exige captura o grabación (evidencia mínima)", async () => {
    const { ids } = await planConInducciones("C1", [{ code: "WEB", progreso: 100 }]);
    await expect(
      registrarReporteCore(prisma, { planInduccionId: ids["WEB"], ...minimo, capturaUrl: undefined, grabacionUrl: undefined, cerrar: true, creadoPorUserId: null }),
    ).rejects.toThrow();
    // Con captura sí permite cerrar (tareas al 100%).
    const r = await registrarReporteCore(prisma, { planInduccionId: ids["WEB"], ...minimo, cerrar: true, creadoPorUserId: null });
    expect(r.id).toBeTruthy();
  });

  it("no permite cerrar si las tareas no están al 100%", async () => {
    const { ids } = await planConInducciones("C1", [{ code: "WEB", progreso: 50 }]);
    await expect(registrarReporteCore(prisma, { planInduccionId: ids["WEB"], ...minimo, cerrar: true, creadoPorUserId: null })).rejects.toThrow();
  });

  it("la matriz deriva el estado de cada inducción de sus CRITERIOS (no del reporte)", async () => {
    // WEB: todos los criterios completados → COMPLETADA. PENSIONES: algunos → EN_PROGRESO.
    // El reporte de cierre NO altera el estado de la matriz (depende solo de los criterios).
    const { ids } = await planConInducciones("C1", [
      { code: "WEB", progreso: 100, criterios: [true, true] },
      { code: "PENSIONES", progreso: 50, criterios: [true, false] },
    ]);
    await registrarReporteCore(prisma, { planInduccionId: ids["WEB"], ...minimo, cerrar: true, creadoPorUserId: null });
    const { items } = await planRepo.listMatrizSeguimiento(prisma, { filtros: {}, sort: SORT, skip: 0, take: 20, ahora: new Date() });
    const fila = items[0];
    expect(fila.celdas["WEB"].estado).toBe("COMPLETADA");
    expect(fila.celdas["PENSIONES"].estado).toBe("EN_PROGRESO");
  });

  it("el responsable del reporte lo fija el servidor desde el asesor activo (no el cliente)", async () => {
    const { ids, asesorUserId } = await planConInducciones("C-resp", [{ code: "WEB" }]);
    const r = await registrarReporteCore(prisma, { planInduccionId: ids["WEB"], proximaAccion: "x", proximaFecha: "2026-07-01", creadoPorUserId: null });
    const rep = await prisma.reporteInduccion.findUniqueOrThrow({ where: { id: r.id } });
    expect(rep.responsableUserId).toBe(asesorUserId);
  });

  it("aislamiento: un asesor no puede reportar en un colegio no asignado", async () => {
    const { ids } = await planConInducciones("No asignado", [{ code: "WEB" }], { conAsesor: false });
    const role = await prisma.role.create({ data: { code: "ASESOR", name: "Asesor", isSystem: true } });
    const user = await prisma.user.create({ data: { username: "a9", name: "A9", passwordHash: "x", roleId: role.id } });
    const profile = await prisma.asesorProfile.create({ data: { userId: user.id, maxColegios: 50 } });
    await expect(
      registrarReporteCore(prisma, { planInduccionId: ids["WEB"], proximaAccion: "x", proximaFecha: "2026-07-01", creadoPorUserId: user.id, restrictToAsesorProfileId: profile.id }),
    ).rejects.toThrow();
  });
});
