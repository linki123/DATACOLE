import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";

// requirePermission devuelve un actor de pruebas (la autorización real se prueba aparte).
vi.mock("@/lib/permissions", () => ({
  requirePermission: vi.fn(async () => ({ id: "tester", role: { code: "JEFE_SISTEMAS", permissions: ["colegios.importar"] } })),
  requireUser: vi.fn(),
  requireRole: vi.fn(),
}));
import { previsualizarImportacion, importarColegios } from "@/modules/importacion/services/importacion-service";

const suite = hasTestDb ? describe : describe.skip;

function csv(rows: string[]): { buffer: Buffer; filename: string } {
  return { buffer: Buffer.from(rows.join("\r\n"), "utf8"), filename: "colegios.csv" };
}
const HEADER = "codigo,nombre,ciudad,estado,activo,asesor";

suite("Importación masiva de colegios — integración", () => {
  const prisma = getTestPrisma();

  beforeEach(async () => {
    await truncateAll();
    // Actor real para satisfacer la FK de auditoría (requirePermission mockeado → id "tester").
    const role = await prisma.role.create({ data: { code: "TESTER", name: "Tester", isSystem: false } });
    await prisma.user.create({ data: { id: "tester", username: "tester", name: "Tester", passwordHash: "x", roleId: role.id, isActive: true } });
  });
  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("CSV válido: crea colegios con su plan automático y código", async () => {
    const file = csv([HEADER, "COL-1,Colegio Uno,Lima,,si,", "COL-2,Colegio Dos,Cusco,,si,"]);
    const r = await importarColegios(file, { estrategia: "rechazar", modo: "parcial" }, prisma);
    expect(r.creados).toBe(2);
    expect(r.planesCreados).toBe(2);
    const colegios = await prisma.colegio.findMany({ where: { codigo: { in: ["COL-1", "COL-2"] } }, select: { id: true } });
    expect(colegios).toHaveLength(2);
    // Cada colegio recibió su plan vigente.
    for (const c of colegios) {
      expect(await prisma.planRecuperacion.count({ where: { colegioId: c.id, vigente: true } })).toBe(1);
    }
  });

  it("columna obligatoria faltante (nombre) → fila con error, no se crea", async () => {
    const file = csv(["codigo,ciudad", "COL-9,Lima"]);
    const preview = await previsualizarImportacion(file, "rechazar", prisma);
    expect(preview.errores).toBe(1);
    const r = await importarColegios(file, { estrategia: "rechazar", modo: "parcial" }, prisma);
    expect(r.creados).toBe(0);
    expect(r.fallidos).toBe(1);
  });

  it("duplicados internos en el archivo (mismo código) → segundo es error", async () => {
    const file = csv([HEADER, "DUP,Uno,Lima,,si,", "DUP,Dos,Lima,,si,"]);
    const preview = await previsualizarImportacion(file, "rechazar", prisma);
    expect(preview.errores).toBe(1);
    expect(preview.nuevos).toBe(1);
  });

  it("reimportar el mismo archivo es idempotente con 'omitir' (no duplica)", async () => {
    const file = csv([HEADER, "IDEM,Colegio Idem,Lima,,si,"]);
    await importarColegios(file, { estrategia: "rechazar", modo: "parcial" }, prisma);
    const r2 = await importarColegios(file, { estrategia: "omitir", modo: "parcial" }, prisma);
    expect(r2.omitidos).toBe(1);
    expect(r2.creados).toBe(0);
    expect(await prisma.colegio.count({ where: { codigo: "IDEM" } })).toBe(1);
  });

  it("'actualizar' modifica campos permitidos sin duplicar ni tocar el plan", async () => {
    const crear = csv([HEADER, "UPD,Nombre Viejo,Lima,,si,"]);
    await importarColegios(crear, { estrategia: "rechazar", modo: "parcial" }, prisma);
    const antes = await prisma.colegio.findUniqueOrThrow({ where: { codigo: "UPD" }, select: { id: true } });
    const planAntes = await prisma.planRecuperacion.findFirstOrThrow({ where: { colegioId: antes.id } });

    const actualizar = csv([HEADER, "UPD,Nombre Nuevo,Arequipa,,si,"]);
    const r = await importarColegios(actualizar, { estrategia: "actualizar", modo: "parcial" }, prisma);
    expect(r.actualizados).toBe(1);
    const despues = await prisma.colegio.findUniqueOrThrow({ where: { codigo: "UPD" } });
    expect(despues.nombre).toBe("Nombre Nuevo");
    expect(despues.ciudad).toBe("Arequipa");
    // El plan NO se recrea ni duplica.
    expect(await prisma.planRecuperacion.count({ where: { colegioId: antes.id, vigente: true } })).toBe(1);
    expect((await prisma.planRecuperacion.findFirstOrThrow({ where: { colegioId: antes.id } })).id).toBe(planAntes.id);
  });

  it("'rechazar' marca como error un código ya existente (no sobrescribe)", async () => {
    await importarColegios(csv([HEADER, "EX,Existente,Lima,,si,"]), { estrategia: "rechazar", modo: "parcial" }, prisma);
    const preview = await previsualizarImportacion(csv([HEADER, "EX,Otro,Lima,,si,"]), "rechazar", prisma);
    expect(preview.errores).toBe(1);
  });

  it("asesor inexistente → fila con error (no crea el colegio)", async () => {
    const file = csv([HEADER, "AS-1,Con asesor,Lima,,si,noexiste"]);
    const r = await importarColegios(file, { estrategia: "rechazar", modo: "parcial" }, prisma);
    expect(r.creados).toBe(0);
    expect(r.fallidos).toBe(1);
    expect(await prisma.colegio.count({ where: { codigo: "AS-1" } })).toBe(0);
  });

  it("asesor inactivo → error", async () => {
    const role = await prisma.role.create({ data: { code: "ASESOR", name: "Asesor", isSystem: true } });
    const user = await prisma.user.create({ data: { username: "inactivo", name: "Inactivo", passwordHash: "x", roleId: role.id, isActive: false } });
    await prisma.asesorProfile.create({ data: { userId: user.id, maxColegios: 50 } });
    const r = await importarColegios(csv([HEADER, "AS-2,Colegio,Lima,,si,inactivo"]), { estrategia: "rechazar", modo: "parcial" }, prisma);
    expect(r.fallidos).toBe(1);
  });

  it("crea el colegio y lo asigna a un asesor válido (por username)", async () => {
    const role = await prisma.role.create({ data: { code: "ASESOR", name: "Asesor", isSystem: true } });
    const user = await prisma.user.create({ data: { username: "ases.ok", name: "Asesor OK", passwordHash: "x", roleId: role.id, isActive: true } });
    const profile = await prisma.asesorProfile.create({ data: { userId: user.id, maxColegios: 50 } });
    const r = await importarColegios(csv([HEADER, "AS-3,Colegio Asignado,Lima,,si,ases.ok"]), { estrategia: "rechazar", modo: "parcial" }, prisma);
    expect(r.creados).toBe(1);
    expect(r.asignacionesCreadas).toBe(1);
    const colegio = await prisma.colegio.findUniqueOrThrow({ where: { codigo: "AS-3" }, select: { id: true } });
    expect(await prisma.asignacionColegio.count({ where: { colegioId: colegio.id, asesorProfileId: profile.id, activo: true } })).toBe(1);
  });

  it("respeta el límite de colegios del asesor (no supera maxColegios)", async () => {
    const role = await prisma.role.create({ data: { code: "ASESOR", name: "Asesor", isSystem: true } });
    const user = await prisma.user.create({ data: { username: "ases.lim", name: "Asesor Lim", passwordHash: "x", roleId: role.id, isActive: true } });
    await prisma.asesorProfile.create({ data: { userId: user.id, maxColegios: 1 } });
    const file = csv([HEADER, "LIM-1,Uno,Lima,,si,ases.lim", "LIM-2,Dos,Lima,,si,ases.lim"]);
    const preview = await previsualizarImportacion(file, "rechazar", prisma);
    expect(preview.asesoresSobreLimite).toBe(1); // la segunda supera el límite
    const r = await importarColegios(file, { estrategia: "rechazar", modo: "parcial" }, prisma);
    expect(r.creados).toBe(1); // solo la primera
    expect(r.fallidos).toBe(1);
  });

  it("modo 'todo o nada': una fila inválida no deja nada importado", async () => {
    const file = csv([HEADER, "OK-1,Bueno,Lima,,si,", ",Sin Codigo Ni Nombre Malo,Lima,,si,noexiste"]);
    await expect(importarColegios(file, { estrategia: "rechazar", modo: "todo_o_nada" }, prisma)).rejects.toThrow();
    expect(await prisma.colegio.count({ where: { codigo: "OK-1" } })).toBe(0); // rollback total
  });

  it("modo 'parcial': continúa con las válidas y reporta las fallidas", async () => {
    const file = csv([HEADER, "P-1,Valido,Lima,,si,", "P-2,Otro,Lima,,si,noexiste"]);
    const r = await importarColegios(file, { estrategia: "rechazar", modo: "parcial" }, prisma);
    expect(r.creados).toBe(1);
    expect(r.fallidos).toBe(1);
    expect(await prisma.colegio.count({ where: { codigo: "P-1" } })).toBe(1);
  });

  it("protección contra fórmulas: un valor que empieza por '=' se guarda como texto (no se ejecuta)", async () => {
    // El parser CSV trata el contenido como texto; la celda nunca se evalúa.
    const file = csv([HEADER, 'FORM-1,"=1+2",Lima,,si,']);
    const r = await importarColegios(file, { estrategia: "rechazar", modo: "parcial" }, prisma);
    expect(r.creados).toBe(1);
    const colegio = await prisma.colegio.findUniqueOrThrow({ where: { codigo: "FORM-1" } });
    expect(colegio.nombre).toBe("=1+2"); // almacenado literal, sin evaluar
  });

  it("rechaza archivos con demasiadas filas", async () => {
    const filas = [HEADER];
    for (let i = 0; i < 1001; i++) filas.push(`BIG-${i},Colegio ${i},Lima,,si,`);
    await expect(previsualizarImportacion(csv(filas), "rechazar", prisma)).rejects.toThrow();
  });

  it("rechaza formatos no soportados", async () => {
    await expect(previsualizarImportacion({ buffer: Buffer.from("x"), filename: "datos.txt" }, "rechazar", prisma)).rejects.toThrow();
  });
});
