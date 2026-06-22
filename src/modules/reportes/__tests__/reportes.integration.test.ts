import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";
import { ConflictError } from "@/lib/errors";
import type { Alcance } from "@/modules/dashboard/types";
import * as repo from "@/modules/reportes/repositories/reportes-repository";

const suite = hasTestDb ? describe : describe.skip;
const GLOBAL: Alcance = { global: true, colegioIds: null };

suite("Reportes (repositorio): alcance y límites", () => {
  const prisma = getTestPrisma();

  async function colegio(nombre: string): Promise<string> {
    return (await prisma.colegio.create({ data: { nombre, activo: true } })).id;
  }

  beforeEach(async () => {
    await truncateAll();
  });
  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("reporteColegios respeta el alcance (aislamiento)", async () => {
    const c1 = await colegio("C1");
    await colegio("C2");
    const todos = await repo.reporteColegios(prisma, GLOBAL, {}, 100);
    expect(todos[0].filas.length).toBe(2);

    const acotado = await repo.reporteColegios(prisma, { global: false, colegioIds: [c1] }, {}, 100);
    expect(acotado[0].filas.length).toBe(1);
    expect(acotado[0].filas[0].colegio).toBe("C1");
  });

  it("rechaza con ConflictError si se excede el límite de filas", async () => {
    await colegio("A");
    await colegio("B");
    await colegio("C");
    await expect(repo.reporteColegios(prisma, GLOBAL, {}, 2)).rejects.toBeInstanceOf(ConflictError);
  });

  it("agrega último nivel y tickets abiertos por colegio (sin N+1)", async () => {
    const c1 = await colegio("C1");
    await prisma.diagnostico.create({
      data: { colegioId: c1, estado: "FINALIZADO", escalaSnapshot: [], valorMaximoEscala: 4, nivelCode: "CRITICO", nivelNombre: "Crítico", porcentaje: 30, finalizadoAt: new Date("2026-05-01T00:00:00Z") },
    });
    await prisma.ticket.create({
      data: { colegioId: c1, asunto: "T", estado: "ABIERTO", fechaLimite: new Date(), slaSnapshot: {} },
    });
    const r = await repo.reporteColegios(prisma, GLOBAL, {}, 100);
    const fila = r[0].filas[0];
    expect(fila.ultimoNivel).toBe("Crítico");
    expect(fila.ticketsAbiertos).toBe(1);
  });

  it("reporteTickets calcula cumplimiento de SLA y excluye cancelados del cumplimiento", async () => {
    const c1 = await colegio("C1");
    const limite = new Date("2026-05-10T00:00:00Z");
    await prisma.ticket.create({ data: { colegioId: c1, asunto: "A tiempo", estado: "RESUELTO", fechaLimite: limite, fechaResolucion: new Date("2026-05-09T00:00:00Z"), slaSnapshot: {} } });
    await prisma.ticket.create({ data: { colegioId: c1, asunto: "Cancelado", estado: "CANCELADO", fechaLimite: limite, fechaResolucion: new Date("2026-05-01T00:00:00Z"), slaSnapshot: {} } });
    const r = await repo.reporteTickets(prisma, GLOBAL, {}, 100);
    const aTiempo = r[0].filas.find((f) => f.asunto === "A tiempo");
    const cancelado = r[0].filas.find((f) => f.asunto === "Cancelado");
    expect(aTiempo?.cumpleResol).toBe("Cumplido");
    expect(cancelado?.cumpleResol).toBe("—");
  });
});
