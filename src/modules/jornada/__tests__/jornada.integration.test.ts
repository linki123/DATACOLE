import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";

let actorId = "A";
const actorName = "Asesor A";
vi.mock("@/lib/permissions", () => ({
  requireUser: vi.fn(async () => ({ id: actorId, name: actorName, username: "a", isActive: true, role: { id: "r", code: "ASESOR", name: "Asesor", permissions: [] } })),
  requirePermission: vi.fn(),
  requireRole: vi.fn(),
}));
import { getMiJornada } from "@/modules/jornada/services/jornada-service";

const suite = hasTestDb ? describe : describe.skip;

suite("Mi jornada — aislamiento del asesor", () => {
  const prisma = getTestPrisma();

  async function user(id: string): Promise<void> {
    const role = await prisma.role.create({ data: { code: `R-${id}`, name: `Rol ${id}`, isSystem: false } });
    await prisma.user.create({ data: { id, username: `u-${id}`, name: id, passwordHash: "x", roleId: role.id, isActive: true } });
  }

  beforeEach(async () => {
    await truncateAll();
    actorId = "A";
  });
  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("solo muestra las actividades del asesor autenticado", async () => {
    await user("A");
    await user("B");
    const c = await prisma.colegio.create({ data: { nombre: "C", activo: true } });
    const ahora = new Date();
    // Reunión de hoy de A, y una de B (no debe verse).
    await prisma.reunion.create({ data: { colegioId: c.id, responsableUserId: "A", fecha: ahora, asunto: "Hoy A", estado: "PROGRAMADA" } });
    await prisma.reunion.create({ data: { colegioId: c.id, responsableUserId: "B", fecha: ahora, asunto: "Hoy B", estado: "PROGRAMADA" } });
    // Reunión vencida de A.
    await prisma.reunion.create({ data: { colegioId: c.id, responsableUserId: "A", fecha: new Date("2020-01-01T12:00:00Z"), asunto: "Vencida A", estado: "PROGRAMADA" } });

    const { nombre, data } = await getMiJornada(prisma);
    expect(nombre).toBe(actorName);
    expect(data.hoy.every((r) => r.colegioNombre === "C")).toBe(true);
    expect(data.hoy.some((r) => r.asunto === "Hoy A")).toBe(true);
    expect(data.hoy.some((r) => r.asunto === "Hoy B")).toBe(false); // aislamiento
    expect(data.vencidas.some((r) => r.asunto === "Vencida A")).toBe(true);
  });

  it("una reunión realizada con reporte no aparece como pendiente de reporte", async () => {
    await user("A");
    const c = await prisma.colegio.create({ data: { nombre: "C", activo: true } });
    const diag = await prisma.diagnostico.create({ data: { colegioId: c.id, estado: "FINALIZADO", escalaSnapshot: [], valorMaximoEscala: 4, finalizadoAt: new Date() } });
    const plan = await prisma.planRecuperacion.create({ data: { colegioId: c.id, diagnosticoId: diag.id, estado: "EN_PROGRESO", vigente: true } });
    const ind = await prisma.planInduccion.create({ data: { planId: plan.id, code: "WEB", nombre: "Web" } });
    const conReporte = await prisma.reunion.create({ data: { colegioId: c.id, responsableUserId: "A", fecha: new Date("2026-06-20T12:00:00Z"), asunto: "Con reporte", estado: "REALIZADA" } });
    await prisma.reunion.create({ data: { colegioId: c.id, responsableUserId: "A", fecha: new Date("2026-06-20T12:00:00Z"), asunto: "Sin reporte", estado: "REALIZADA" } });
    await prisma.reporteInduccion.create({ data: { planInduccionId: ind.id, proximaAccion: "x", reunionId: conReporte.id } });

    const { data } = await getMiJornada(prisma);
    const asuntos = data.realizadasSinReporte.map((r) => r.asunto);
    expect(asuntos).toContain("Sin reporte");
    expect(asuntos).not.toContain("Con reporte"); // trazabilidad por reunionId
  });
});
