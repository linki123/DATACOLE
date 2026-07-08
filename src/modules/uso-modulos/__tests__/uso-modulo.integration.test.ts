import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";
vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn(async () => ({ id: "jefe", name: "Jefe", role: { code: "JEFE_SISTEMAS", permissions: [] } })), requireUser: vi.fn(), requireRole: vi.fn() }));
vi.mock("@/modules/asesores/isolation", () => ({ resolverRestriccionAsesor: vi.fn(async () => undefined) }));
vi.mock("@/lib/prisma", async () => {
  const { getTestPrisma } = await import("@/test/integration-db");
  return { prisma: getTestPrisma() };
});
import { aplicarImportacion, previewImportacion, registrarUsoCore } from "@/modules/uso-modulos/services/uso-modulo-service";
import { usoOperacionesTotales, cuentasBajoUso } from "@/modules/metas/repositories/metrica-repository";

const suite = hasTestDb ? describe : describe.skip;
const csv = (s: string) => Buffer.from(s, "utf8");

suite("M20 — uso de módulos", () => {
  const prisma = getTestPrisma();

  async function base() {
    const role = await prisma.role.create({ data: { code: "R_USO", name: "Rol Uso", isSystem: false } });
    for (const id of ["u", "jefe"]) await prisma.user.create({ data: { id, username: id, name: id, passwordHash: "x", roleId: role.id, isActive: true } });
    const colegio = await prisma.colegio.create({ data: { nombre: "Colegio 1", codigo: "C001", activo: true } });
    const modulo = await prisma.moduloDiagnostico.create({ data: { code: "WEB", nombre: "Web", activo: true } });
    return { colegioId: colegio.id, moduloId: modulo.id };
  }

  beforeEach(async () => {
    await truncateAll();
  });
  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("registro individual idempotente: misma identidad actualiza, no duplica", async () => {
    const { colegioId, moduloId } = await base();
    const r1 = await registrarUsoCore(prisma, { colegioId, moduloId, anio: 2026, mes: 5, cantidadUso: 100, porcentajeUso: 40, usuariosActivos: 10, totalUsuarios: 20, observacion: null, actorUserId: "u" });
    expect(r1.accion).toBe("creado");
    const r2 = await registrarUsoCore(prisma, { colegioId, moduloId, anio: 2026, mes: 5, cantidadUso: 150, porcentajeUso: 50, usuariosActivos: 12, totalUsuarios: 20, observacion: null, actorUserId: "u" });
    expect(r2.accion).toBe("actualizado");
    expect(await prisma.usoModuloPeriodo.count({ where: { colegioId, moduloId, anio: 2026, mes: 5 } })).toBe(1);
    const row = await prisma.usoModuloPeriodo.findFirst({ where: { colegioId, moduloId, anio: 2026, mes: 5 } });
    expect(row!.cantidadUso).toBe(150); // valor actualizado
  });

  it("rechaza usuarios activos > total", async () => {
    const { colegioId, moduloId } = await base();
    await expect(registrarUsoCore(prisma, { colegioId, moduloId, anio: 2026, mes: 5, cantidadUso: 1, porcentajeUso: null, usuariosActivos: 30, totalUsuarios: 10, observacion: null, actorUserId: "u" })).rejects.toThrow();
  });

  it("vista previa NO modifica la base y detecta códigos inexistentes", async () => {
    await base();
    const archivo = csv("codigo_colegio,codigo_modulo,periodo,cantidad_uso\nC001,WEB,2026-05,100\nCXX,WEB,2026-05,5\nC001,NOPE,2026-05,5\n");
    const preview = await previewImportacion(archivo, ".csv", { anio: 2026, mes: 5 });
    expect(preview.filasTotales).toBe(3);
    expect(preview.validas).toBe(1);
    expect(preview.invalidas).toBe(2);
    expect(preview.errores.some((e) => e.codigo === "COLEGIO_NO_EXISTE")).toBe(true);
    expect(preview.errores.some((e) => e.codigo === "MODULO_NO_EXISTE")).toBe(true);
    expect(await prisma.usoModuloPeriodo.count()).toBe(0); // no escribió nada
  });

  it("importación parcial aplica válidas y reporta inválidas; reprocesar es idempotente", async () => {
    await base();
    const archivo = csv("codigo_colegio,codigo_modulo,periodo,cantidad_uso\nC001,WEB,2026-05,100\nCXX,WEB,2026-05,5\n");
    const r1 = await aplicarImportacion(archivo, ".csv", { anio: 2026, mes: 5 }, "PARCIAL", "uso.csv");
    expect(r1.estado).toBe("COMPLETADA_CON_ERRORES");
    expect(r1.creados).toBe(1);
    expect(await prisma.usoModuloPeriodo.count()).toBe(1);
    expect(await prisma.importacionUsoError.count({ where: { importacionId: r1.importacionId } })).toBe(1);
    // Reprocesar el mismo archivo no duplica (actualiza).
    const r2 = await aplicarImportacion(archivo, ".csv", { anio: 2026, mes: 5 }, "PARCIAL", "uso.csv");
    expect(r2.actualizados).toBe(1);
    expect(await prisma.usoModuloPeriodo.count()).toBe(1);
  });

  it("todo-o-nada: una fila inválida aborta toda la importación", async () => {
    await base();
    const archivo = csv("codigo_colegio,codigo_modulo,periodo,cantidad_uso\nC001,WEB,2026-05,100\nCXX,WEB,2026-05,5\n");
    const r = await aplicarImportacion(archivo, ".csv", { anio: 2026, mes: 5 }, "TODO_O_NADA", "uso.csv");
    expect(r.estado).toBe("FALLIDA");
    expect(r.creados).toBe(0);
    expect(await prisma.usoModuloPeriodo.count()).toBe(0); // no se escribió ninguna fila
  });

  it("detecta duplicado dentro del archivo (misma identidad repetida)", async () => {
    await base();
    const archivo = csv("codigo_colegio,codigo_modulo,periodo,cantidad_uso\nC001,WEB,2026-05,100\nC001,WEB,2026-05,200\n");
    const preview = await previewImportacion(archivo, ".csv", { anio: 2026, mes: 5 });
    expect(preview.duplicadosArchivo).toBe(1);
  });

  it("métricas mensuales leen UsoModuloPeriodo (SIN_DATOS si no hay registros)", async () => {
    const { colegioId, moduloId } = await base();
    const rango = { inicio: new Date(Date.UTC(2026, 4, 1)), fin: new Date(Date.UTC(2026, 5, 1)) };
    const ctx = { db: prisma, rango, userId: null };
    expect(await usoOperacionesTotales(ctx)).toBeNull(); // sin registros → SIN_DATOS
    await registrarUsoCore(prisma, { colegioId, moduloId, anio: 2026, mes: 5, cantidadUso: 8, porcentajeUso: 20, usuariosActivos: null, totalUsuarios: null, observacion: null, actorUserId: "u" });
    expect(await usoOperacionesTotales(ctx)).toBe(8);
    expect(await cuentasBajoUso(ctx)).toBe(1); // 8 < umbral 10
  });
});
