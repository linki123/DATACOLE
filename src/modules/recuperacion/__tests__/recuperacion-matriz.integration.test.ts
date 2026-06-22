import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";
import * as repo from "@/modules/recuperacion/repositories/plan-repository";
import type { EstadoPlan } from "@/modules/recuperacion/estados";

const suite = hasTestDb ? describe : describe.skip;
const SORT = { field: "colegio" as const, dir: "asc" as const };

suite("Matriz de recuperación (repositorio)", () => {
  const prisma = getTestPrisma();

  async function colegio(nombre: string): Promise<string> {
    return (await prisma.colegio.create({ data: { nombre, activo: true } })).id;
  }
  async function plan(
    colegioId: string,
    opts: { estado?: EstadoPlan; progreso?: number; fechaObjetivo?: Date | null; inducciones?: { code: string; progreso: number; tareas?: { avance: number; proximaFecha?: Date }[] }[] },
  ): Promise<string> {
    const diag = await prisma.diagnostico.create({
      data: { colegioId, estado: "FINALIZADO", escalaSnapshot: [], valorMaximoEscala: 4, nivelCode: "REGULAR", nivelNombre: "Regular", porcentaje: 60, finalizadoAt: new Date() },
    });
    const estado = opts.estado ?? "EN_PROGRESO";
    const p = await prisma.planRecuperacion.create({
      data: { colegioId, diagnosticoId: diag.id, estado, vigente: estado === "ABIERTO" || estado === "EN_PROGRESO", progreso: opts.progreso ?? 0, fechaObjetivo: opts.fechaObjetivo ?? null },
    });
    for (const ind of opts.inducciones ?? []) {
      const pi = await prisma.planInduccion.create({ data: { planId: p.id, code: ind.code, nombre: ind.code, progreso: ind.progreso } });
      for (const t of ind.tareas ?? []) {
        await prisma.tareaPlan.create({ data: { planInduccionId: pi.id, titulo: "t", avance: t.avance, proximaFecha: t.proximaFecha ?? null } });
      }
    }
    return p.id;
  }

  beforeEach(async () => {
    await truncateAll();
  });
  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("reutiliza el progreso persistido y deriva el estado por inducción (consciente del reporte)", async () => {
    const c1 = await colegio("C1");
    await plan(c1, {
      estado: "EN_PROGRESO",
      progreso: 50,
      inducciones: [
        { code: "FINANZAS", progreso: 100 }, // 100% pero SIN reporte mínimo → no completada
        { code: "AULA", progreso: 40, tareas: [{ avance: 40, proximaFecha: new Date("2020-01-01T00:00:00Z") }] }, // vencida
        { code: "WEB", progreso: 0 },
      ],
    });

    const { items } = await repo.listMatrizSeguimiento(prisma, { filtros: {}, sort: SORT, skip: 0, take: 20, ahora: new Date() });
    expect(items).toHaveLength(1);
    const fila = items[0];
    expect(fila.progreso).toBe(50);
    // 100% sin reporte mínimo → EN_PROGRESO (no se completa solo por avance).
    expect(fila.celdas["FINANZAS"].estado).toBe("EN_PROGRESO");
    expect(fila.celdas["AULA"].estado).toBe("VENCIDA");
    expect(fila.celdas["WEB"].estado).toBe("PENDIENTE");
    // Inducción no presente en el plan → celda ausente ("No agregada" en la UI).
    expect(fila.celdas["NOTIFICACIONES"]).toBeUndefined();
  });

  it("respeta el alcance del asesor (aislamiento por colegio asignado)", async () => {
    const c1 = await colegio("C1");
    const c2 = await colegio("C2");
    await plan(c1, { inducciones: [{ code: "FINANZAS", progreso: 10 }] });
    await plan(c2, { inducciones: [{ code: "FINANZAS", progreso: 20 }] });
    // Asesor con perfil asignado solo a c1.
    const role = await prisma.role.create({ data: { code: "ASESOR", name: "Asesor", isSystem: true } });
    const user = await prisma.user.create({ data: { username: "a1", name: "A1", passwordHash: "x", roleId: role.id } });
    const profile = await prisma.asesorProfile.create({ data: { userId: user.id, maxColegios: 50 } });
    await prisma.asignacionColegio.create({ data: { asesorProfileId: profile.id, colegioId: c1, activo: true } });

    const { items } = await repo.listMatrizSeguimiento(prisma, { filtros: {}, sort: SORT, skip: 0, take: 20, ahora: new Date() }, { restrictToAsesorProfileId: profile.id });
    expect(items.map((i) => i.colegioNombre)).toEqual(["C1"]);
  });

  it("filtra por estado del plan y por avance", async () => {
    const c1 = await colegio("C1");
    const c2 = await colegio("C2");
    await plan(c1, { estado: "EN_PROGRESO", progreso: 100 });
    await plan(c2, { estado: "CERRADO", progreso: 100 });

    const enProgreso = await repo.listMatrizSeguimiento(prisma, { filtros: { estadoPlan: "EN_PROGRESO" }, sort: SORT, skip: 0, take: 20, ahora: new Date() });
    expect(enProgreso.items.map((i) => i.colegioNombre)).toEqual(["C1"]);

    const completadas = await repo.listMatrizSeguimiento(prisma, { filtros: { avance: "completada" }, sort: SORT, skip: 0, take: 20, ahora: new Date() });
    expect(completadas.total).toBe(2);
  });

  it("la matriz y el detalle muestran el MISMO progreso (persistido por el servidor)", async () => {
    const c1 = await colegio("C1");
    const planId = await plan(c1, { progreso: 75, inducciones: [{ code: "FINANZAS", progreso: 75 }] });
    const { items } = await repo.listMatrizSeguimiento(prisma, { filtros: {}, sort: SORT, skip: 0, take: 20, ahora: new Date() });
    const fila = items.find((i) => i.planId === planId)!;
    const detalle = await repo.getPlanById(planId, prisma);
    expect(fila.progreso).toBe(detalle?.progreso);
    expect(fila.celdas["FINANZAS"].progreso).toBe(detalle?.inducciones.find((i) => i.code === "FINANZAS")?.progreso);
  });

  it("marca el plan como atrasado cuando la fecha objetivo pasó y el progreso < 100", async () => {
    const c1 = await colegio("C1");
    await plan(c1, { estado: "EN_PROGRESO", progreso: 30, fechaObjetivo: new Date("2020-01-01T00:00:00Z") });
    const { items } = await repo.listMatrizSeguimiento(prisma, { filtros: {}, sort: SORT, skip: 0, take: 20, ahora: new Date() });
    expect(items[0].atrasado).toBe(true);

    const soloAtrasados = await repo.listMatrizSeguimiento(prisma, { filtros: { atrasados: true }, sort: SORT, skip: 0, take: 20, ahora: new Date() });
    expect(soloAtrasados.total).toBe(1);
  });
});
