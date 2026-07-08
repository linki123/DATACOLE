import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";

vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn(), requireUser: vi.fn(), requireRole: vi.fn() }));
import { actualizarActividadCore, crearActividadCore, marcarEstadoCore, reprogramarActividadCore } from "@/modules/actividades/services/actividad-service";

const suite = hasTestDb ? describe : describe.skip;
const F1 = "2026-06-15T14:00:00.000Z";
const F2 = "2026-06-20T16:00:00.000Z";

suite("Actividades del calendario (núcleo)", () => {
  const prisma = getTestPrisma();
  let roleId = "";
  let seq = 0;

  async function user(name: string) {
    seq++;
    return prisma.user.create({ data: { username: `u${seq}`, name, passwordHash: "x", isActive: true, roleId } });
  }
  async function colegio(nombre = "Colegio") {
    return prisma.colegio.create({ data: { nombre, activo: true } });
  }
  function base(creadorUserId: string, asignados: string[]) {
    return { titulo: "Actividad", descripcion: null, colegioId: null as string | null, prioridad: "MEDIA" as const, ubicacionEnlace: null, recordatorioMinutos: null, fechaProgramada: F1, creadorUserId, asignadosUserIds: asignados, planInduccionIds: [] as string[] };
  }

  beforeEach(async () => {
    await truncateAll();
    seq++;
    roleId = (await prisma.role.create({ data: { name: `Rol ${seq}` } })).id;
  });
  afterAll(async () => { await disconnectTestPrisma(); });

  it("asigna a varios; cada asignado mantiene su propio estado (completar para uno no completa al otro)", async () => {
    const u1 = await user("Ana");
    const u2 = await user("Beto");
    const a = await crearActividadCore(prisma, base(u1.id, [u1.id, u2.id]));
    const inicial = await prisma.actividadAsignacion.findMany({ where: { actividadId: a.id } });
    expect(inicial).toHaveLength(2);
    expect(inicial.every((x) => x.estado === "PENDIENTE")).toBe(true);

    await marcarEstadoCore(prisma, { actividadId: a.id, userId: u1.id, estado: "REALIZADA", actorUserId: u1.id });
    const after = new Map((await prisma.actividadAsignacion.findMany({ where: { actividadId: a.id } })).map((x) => [x.userId, x]));
    expect(after.get(u1.id)!.estado).toBe("REALIZADA");
    expect(after.get(u1.id)!.completadaAt).not.toBeNull();
    expect(after.get(u2.id)!.estado).toBe("PENDIENTE");
  });

  it("marcar realizada dos veces es idempotente (no duplica; segunda vez ConflictError)", async () => {
    const u1 = await user("Ana");
    const a = await crearActividadCore(prisma, base(u1.id, [u1.id]));
    await marcarEstadoCore(prisma, { actividadId: a.id, userId: u1.id, estado: "REALIZADA", actorUserId: u1.id });
    await expect(marcarEstadoCore(prisma, { actividadId: a.id, userId: u1.id, estado: "REALIZADA", actorUserId: u1.id })).rejects.toBeInstanceOf(ConflictError);
    expect(await prisma.actividadAsignacion.count({ where: { actividadId: a.id, estado: "REALIZADA" } })).toBe(1);
  });

  it("reprogramar conserva la fecha anterior y no crea otro evento", async () => {
    const u1 = await user("Ana");
    const a = await crearActividadCore(prisma, base(u1.id, [u1.id]));
    await reprogramarActividadCore(prisma, { id: a.id, fechaNueva: F2, actorUserId: u1.id });
    const row = await prisma.actividadPendiente.findUnique({ where: { id: a.id } });
    expect(row!.fechaProgramada.toISOString()).toBe(F2);
    expect(row!.fechaProgramadaAnterior!.toISOString()).toBe(F1);
    expect(await prisma.actividadPendiente.count()).toBe(1);
    expect((await prisma.actividadAsignacion.findFirst({ where: { actividadId: a.id } }))!.estado).toBe("REPROGRAMADA");
  });

  it("aislamiento: un asesor no crea con un colegio que no tiene asignado", async () => {
    const u1 = await user("Ana");
    const perfil = await prisma.asesorProfile.create({ data: { userId: u1.id } });
    const c = await colegio();
    const input = { ...base(u1.id, [u1.id]), colegioId: c.id, restrictToAsesorProfileId: perfil.id };
    await expect(crearActividadCore(prisma, input)).rejects.toBeInstanceOf(NotFoundError);
    await prisma.asignacionColegio.create({ data: { asesorProfileId: perfil.id, colegioId: c.id, activo: true } });
    const ok = await crearActividadCore(prisma, input);
    expect(ok.id).toBeTruthy();
  });

  it("edición completa de un pendiente actualiza título, colegio, fecha, fin y descripción", async () => {
    const u1 = await user("Ana");
    const c = await colegio("Destino");
    const a = await crearActividadCore(prisma, base(u1.id, [u1.id]));
    await actualizarActividadCore(prisma, {
      id: a.id,
      data: { titulo: "Editado", descripcion: "Nueva desc", colegioId: c.id, prioridad: "MEDIA", fechaProgramada: F2, fin: F2, planInduccionIds: [] },
      actorUserId: u1.id,
    });
    const row = await prisma.actividadPendiente.findUnique({ where: { id: a.id } });
    expect(row!.titulo).toBe("Editado");
    expect(row!.descripcion).toBe("Nueva desc");
    expect(row!.colegioId).toBe(c.id);
    expect(row!.fechaProgramada.toISOString()).toBe(F2);
    expect(row!.fin!.toISOString()).toBe(F2);
  });

  it("rechaza inducciones de otro colegio; acepta las del mismo colegio", async () => {
    const u1 = await user("Ana");
    const cA = await colegio("A");
    const cB = await colegio("B");
    const planA = await prisma.planRecuperacion.create({ data: { colegioId: cA.id } });
    const indA = await prisma.planInduccion.create({ data: { planId: planA.id, code: "I1", nombre: "Inducción A" } });
    await expect(crearActividadCore(prisma, { ...base(u1.id, [u1.id]), colegioId: cB.id, planInduccionIds: [indA.id] })).rejects.toBeInstanceOf(ValidationError);
    const ok = await crearActividadCore(prisma, { ...base(u1.id, [u1.id]), colegioId: cA.id, planInduccionIds: [indA.id] });
    expect(await prisma.actividadInduccion.count({ where: { actividadId: ok.id } })).toBe(1);
  });
});
