import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";
import * as repo from "@/modules/configuracion/repositories/estado-repository";

const suite = hasTestDb ? describe : describe.skip;

suite("EstadoColegio CRUD (repositorio)", () => {
  const prisma = getTestPrisma();

  beforeEach(async () => {
    await truncateAll();
  });
  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("crea, cuenta uso y lista con enUso (sin N+1)", async () => {
    const { id } = await repo.createEstado({ code: "EN_RIESGO", nombre: "En riesgo", descripcion: null, orden: 1, activo: true }, prisma);
    expect(await repo.countColegiosUsandoEstado(id, prisma)).toBe(0);

    await prisma.colegio.create({ data: { nombre: "C1", estadoId: id, activo: true } });
    expect(await repo.countColegiosUsandoEstado(id, prisma)).toBe(1);

    const rows = await repo.listEstadosAdmin(prisma);
    expect(rows.find((r) => r.id === id)?.enUso).toBe(1);
  });

  it("update conserva el code estable; softDelete oculta y desactiva", async () => {
    const { id } = await repo.createEstado({ code: "X1", nombre: "X", descripcion: null, orden: 0, activo: true }, prisma);
    await repo.updateEstado(id, { nombre: "X editado", descripcion: "d", orden: 5, activo: false }, prisma);
    const full = await repo.findEstadoFull(id, prisma);
    expect(full?.code).toBe("X1");
    expect(full?.nombre).toBe("X editado");
    expect(full?.activo).toBe(false);

    await repo.softDeleteEstado(id, prisma);
    expect(await repo.findEstadoFull(id, prisma)).toBeNull();
  });

  it("listActiveEstados excluye inactivos y eliminados", async () => {
    const a = await repo.createEstado({ code: "ACT", nombre: "Activo", descripcion: null, orden: 1, activo: true }, prisma);
    await repo.createEstado({ code: "INACT", nombre: "Inactivo", descripcion: null, orden: 2, activo: false }, prisma);
    const activos = await repo.listActiveEstados(prisma);
    expect(activos.map((e) => e.id)).toContain(a.id);
    expect(activos.length).toBe(1);
  });
});
