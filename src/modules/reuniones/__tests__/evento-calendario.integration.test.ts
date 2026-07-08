import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";
import { ValidationError } from "@/lib/errors";

vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn(), requireUser: vi.fn(), requireRole: vi.fn() }));
import { actualizarEventoCalendarioCore, crearEventoCalendarioCore, realizarReunionCore } from "@/modules/reuniones/services/reunion-service";

const suite = hasTestDb ? describe : describe.skip;
const F = "2026-06-15T14:00:00.000Z";
const FIN = "2026-06-15T15:00:00.000Z";
const F2 = "2026-06-20T16:00:00.000Z";

suite("Creación de eventos desde el calendario (núcleo)", () => {
  const prisma = getTestPrisma();
  let roleId = "";
  let colegioId = "";
  let seq = 0;

  async function user(name: string) {
    seq++;
    return prisma.user.create({ data: { username: `u${seq}`, name, passwordHash: "x", isActive: true, roleId } });
  }
  function base(asignados: string[]) {
    return { colegioId, titulo: "Reunión", fecha: F, fin: FIN, descripcion: undefined, ubicacionEnlace: undefined, planInduccionIds: [] as string[], asignadosUserIds: asignados, creadorUserId: asignados[0] ?? null };
  }

  beforeEach(async () => {
    await truncateAll();
    seq++;
    roleId = (await prisma.role.create({ data: { name: `Rol ${seq}` } })).id;
    colegioId = (await prisma.colegio.create({ data: { nombre: "C", activo: true } })).id;
  });
  afterAll(async () => { await disconnectTestPrisma(); });

  it("crea una reunión PROGRAMADA, sin resultado y con recordatorio de 60 min", async () => {
    const u = await user("Ana");
    const { ids } = await crearEventoCalendarioCore(prisma, base([u.id]));
    expect(ids).toHaveLength(1);
    const r = await prisma.reunion.findUnique({ where: { id: ids[0] } });
    expect(r!.estado).toBe("PROGRAMADA");
    expect(r!.resultado).toBeNull(); // no se pide resultado al agendar
    expect(r!.recordatorioMinutos).toBe(60); // recordatorio automático
    expect(r!.fin!.toISOString()).toBe(FIN);
  });

  it("la reunión registra su resultado solo al marcarla realizada", async () => {
    const u = await user("Ana");
    const { ids } = await crearEventoCalendarioCore(prisma, base([u.id]));
    await realizarReunionCore(prisma, { id: ids[0], resultado: "Conversado", actorUserId: u.id });
    const r = await prisma.reunion.findUnique({ where: { id: ids[0] } });
    expect(r!.estado).toBe("REALIZADA");
    expect(r!.resultado).toBe("Conversado");
  });

  it("jefatura asigna a varios asesores: una reunión por asesor, cada uno con su propio estado", async () => {
    const jefe = await user("Jefe");
    const u1 = await user("Ana");
    const u2 = await user("Beto");
    const { ids } = await crearEventoCalendarioCore(prisma, { ...base([u1.id, u2.id]), creadorUserId: jefe.id });
    expect(ids).toHaveLength(2);
    const reuniones = await prisma.reunion.findMany({ where: { id: { in: ids } }, orderBy: { responsableUserId: "asc" } });
    expect(new Set(reuniones.map((r) => r.responsableUserId))).toEqual(new Set([u1.id, u2.id]));
    expect(reuniones.every((r) => r.estado === "PROGRAMADA")).toBe(true);

    // Marcar realizada la de un asesor no afecta la del otro.
    const deU1 = reuniones.find((r) => r.responsableUserId === u1.id)!;
    await realizarReunionCore(prisma, { id: deU1.id, resultado: "ok", actorUserId: u1.id });
    const after = await prisma.reunion.findMany({ where: { id: { in: ids } } });
    expect(after.find((r) => r.responsableUserId === u1.id)!.estado).toBe("REALIZADA");
    expect(after.find((r) => r.responsableUserId === u2.id)!.estado).toBe("PROGRAMADA");
  });

  it("rechaza inducciones de otro colegio (se filtran por colegio)", async () => {
    const u = await user("Ana");
    const otro = await prisma.colegio.create({ data: { nombre: "Otro", activo: true } });
    const plan = await prisma.planRecuperacion.create({ data: { colegioId: otro.id } });
    const ind = await prisma.planInduccion.create({ data: { planId: plan.id, code: "i", nombre: "Ind" } });
    await expect(crearEventoCalendarioCore(prisma, { ...base([u.id]), planInduccionIds: [ind.id] })).rejects.toBeInstanceOf(ValidationError);
  });

  it("la asignación múltiple comparte un grupoCalendarioId común (no nulo)", async () => {
    const jefe = await user("Jefe");
    const u1 = await user("Ana");
    const u2 = await user("Beto");
    const { ids } = await crearEventoCalendarioCore(prisma, { ...base([u1.id, u2.id]), creadorUserId: jefe.id });
    const grupos = (await prisma.reunion.findMany({ where: { id: { in: ids } }, select: { grupoCalendarioId: true } })).map((r) => r.grupoCalendarioId);
    expect(grupos[0]).toBeTruthy();
    expect(new Set(grupos).size).toBe(1); // mismo grupo
    // Una sola asignación NO crea grupo.
    const sola = await crearEventoCalendarioCore(prisma, base([u1.id]));
    expect((await prisma.reunion.findUnique({ where: { id: sola.ids[0] } }))!.grupoCalendarioId).toBeNull();
  });

  it("editar una sola asignación no afecta a las demás", async () => {
    const jefe = await user("Jefe");
    const u1 = await user("Ana");
    const u2 = await user("Beto");
    const { ids } = await crearEventoCalendarioCore(prisma, { ...base([u1.id, u2.id]), creadorUserId: jefe.id });
    await actualizarEventoCalendarioCore(prisma, { id: ids[0], data: { titulo: "Solo esta", colegioId, fecha: F2, planInduccionIds: [] }, alcance: "una", actorUserId: jefe.id });
    const r = await prisma.reunion.findMany({ where: { id: { in: ids } } });
    expect(r.find((x) => x.id === ids[0])!.asunto).toBe("Solo esta");
    expect(r.find((x) => x.id === ids[1])!.asunto).toBe("Reunión"); // intacta
  });

  it("editar todo el grupo sincroniza campos compartidos pero no el estado/realización individual, sin duplicar", async () => {
    const jefe = await user("Jefe");
    const u1 = await user("Ana");
    const u2 = await user("Beto");
    const u3 = await user("Caro");
    const { ids } = await crearEventoCalendarioCore(prisma, { ...base([u1.id, u2.id, u3.id]), creadorUserId: jefe.id });
    // u2 marca la suya como realizada (estado individual + fecha real propios).
    await realizarReunionCore(prisma, { id: ids[1], resultado: "ok", actorUserId: u2.id });

    await actualizarEventoCalendarioCore(prisma, { id: ids[0], data: { titulo: "Grupo nuevo", colegioId, fecha: F2, planInduccionIds: [] }, alcance: "grupo", actorUserId: jefe.id });

    const r = new Map((await prisma.reunion.findMany({ where: { id: { in: ids } } })).map((x) => [x.id, x]));
    // Copias editables (u1, u3) sincronizadas.
    expect(r.get(ids[0])!.asunto).toBe("Grupo nuevo");
    expect(r.get(ids[2])!.asunto).toBe("Grupo nuevo");
    expect(r.get(ids[0])!.fecha.toISOString()).toBe(F2);
    // La realizada (u2) conserva su estado, su título y su fecha real (no se sincroniza).
    expect(r.get(ids[1])!.estado).toBe("REALIZADA");
    expect(r.get(ids[1])!.asunto).toBe("Reunión");
    expect(r.get(ids[1])!.realizadaAt).not.toBeNull();
    // No se duplicaron reuniones.
    expect(await prisma.reunion.count()).toBe(3);
  });
});
