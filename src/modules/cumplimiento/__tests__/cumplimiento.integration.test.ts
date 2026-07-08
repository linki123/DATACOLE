import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";
import type { EstadoReunion } from "@/generated/prisma/client";

vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn(), requireUser: vi.fn(), requireRole: vi.fn() }));
import { computeCumplimientoCore } from "@/modules/cumplimiento/services/cumplimiento-service";
import { crearActividadCore } from "@/modules/actividades/services/actividad-service";

const suite = hasTestDb ? describe : describe.skip;
// 2026-06-15T18:00Z = 13:00 Lima del 15 → rango de día Lima = [2026-06-15T05:00Z, 2026-06-16T05:00Z)
const AHORA = new Date("2026-06-15T18:00:00.000Z");

suite("Cumplimiento diario (núcleo, America/Lima)", () => {
  const prisma = getTestPrisma();
  let roleId = "";
  let colegioId = "";
  let seq = 0;

  async function user(name: string) {
    seq++;
    return prisma.user.create({ data: { username: `u${seq}`, name, passwordHash: "x", isActive: true, roleId } });
  }
  async function reunion(p: { userId: string; estado: EstadoReunion; fecha: string; realizadaAt?: string }) {
    return prisma.reunion.create({
      data: {
        colegioId, asunto: "x", fecha: new Date(p.fecha), estado: p.estado, responsableUserId: p.userId,
        realizadaAt: p.realizadaAt ? new Date(p.realizadaAt) : p.estado === "REALIZADA" ? new Date(p.fecha) : null,
      },
    });
  }

  beforeEach(async () => {
    await truncateAll();
    seq++;
    roleId = (await prisma.role.create({ data: { name: `Rol ${seq}` } })).id;
    colegioId = (await prisma.colegio.create({ data: { nombre: "C", activo: true } })).id;
  });
  afterAll(async () => { await disconnectTestPrisma(); });

  it("cuenta reuniones realizadas hoy; ignora canceladas y solo programadas", async () => {
    const u = await user("Ana");
    await reunion({ userId: u.id, estado: "REALIZADA", fecha: "2026-06-15T15:00:00Z" });
    await reunion({ userId: u.id, estado: "REALIZADA", fecha: "2026-06-15T16:00:00Z" });
    await reunion({ userId: u.id, estado: "PROGRAMADA", fecha: "2026-06-15T17:00:00Z" }); // no realizada
    await reunion({ userId: u.id, estado: "CANCELADA", fecha: "2026-06-15T17:30:00Z" }); // cancelada
    const r = await computeCumplimientoCore(prisma, u.id, AHORA);
    expect(r.realizadasHoy).toBe(2);
    expect(r.umbral).toBe(4); // fallback por defecto sin fila de configuración
    expect(r.estado).toBe("EN_PROGRESO");
  });

  it("cuenta por la fecha REAL (realizadaAt), no por la programada", async () => {
    const u = await user("Ana");
    // Programada AYER pero realizada HOY → cuenta hoy.
    await reunion({ userId: u.id, estado: "REALIZADA", fecha: "2026-06-14T15:00:00Z", realizadaAt: "2026-06-15T16:00:00Z" });
    // Realizada AYER (realizadaAt ayer) → NO cuenta hoy.
    await reunion({ userId: u.id, estado: "REALIZADA", fecha: "2026-06-14T15:00:00Z", realizadaAt: "2026-06-14T15:00:00Z" });
    const r = await computeCumplimientoCore(prisma, u.id, AHORA);
    expect(r.realizadasHoy).toBe(1);
  });

  it("una reunión con varias inducciones cuenta una sola vez", async () => {
    const u = await user("Ana");
    const reu = await reunion({ userId: u.id, estado: "REALIZADA", fecha: "2026-06-15T15:00:00Z" });
    const plan = await prisma.planRecuperacion.create({ data: { colegioId } });
    const i1 = await prisma.planInduccion.create({ data: { planId: plan.id, code: "a", nombre: "A" } });
    const i2 = await prisma.planInduccion.create({ data: { planId: plan.id, code: "b", nombre: "B" } });
    await prisma.reunionInduccion.create({ data: { reunionId: reu.id, planInduccionId: i1.id } });
    await prisma.reunionInduccion.create({ data: { reunionId: reu.id, planInduccionId: i2.id } });
    const r = await computeCumplimientoCore(prisma, u.id, AHORA);
    expect(r.realizadasHoy).toBe(1);
  });

  it("cuatro realizadas → BUENO; las de otro asesor no cuentan (aislamiento)", async () => {
    const u = await user("Ana");
    const otro = await user("Beto");
    for (let i = 0; i < 4; i++) await reunion({ userId: u.id, estado: "REALIZADA", fecha: `2026-06-15T1${i}:00:00Z` });
    await reunion({ userId: otro.id, estado: "REALIZADA", fecha: "2026-06-15T15:00:00Z" });
    const r = await computeCumplimientoCore(prisma, u.id, AHORA);
    expect(r.realizadasHoy).toBe(4);
    expect(r.estado).toBe("BUENO");
  });

  it("los pendientes genéricos no cuentan como reunión realizada", async () => {
    const u = await user("Ana");
    await crearActividadCore(prisma, { titulo: "Pendiente", descripcion: null, colegioId: null, prioridad: "MEDIA", ubicacionEnlace: null, recordatorioMinutos: null, fechaProgramada: "2026-06-15T15:00:00Z", creadorUserId: u.id, asignadosUserIds: [u.id], planInduccionIds: [] });
    const r = await computeCumplimientoCore(prisma, u.id, AHORA);
    expect(r.realizadasHoy).toBe(0);
  });
});
