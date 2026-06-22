import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";

vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn(), requireUser: vi.fn(), requireRole: vi.fn() }));
import {
  asignarCore,
  comentarCore,
  crearTicketCore,
  iniciarCore,
  reabrirCore,
  resolverCore,
  retirarAsignacionCore,
  tomarCore,
} from "@/modules/tickets/services/ticket-service";

const suite = hasTestDb ? describe : describe.skip;

suite("Tickets — autoasignación, asignación por jefatura y solo-lectura", () => {
  const prisma = getTestPrisma();

  async function colegio(): Promise<string> {
    return (await prisma.colegio.create({ data: { nombre: "C", activo: true } })).id;
  }
  async function catalogos(): Promise<{ soporteId: string; mediaId: string }> {
    const soporte = await prisma.categoriaTicket.create({ data: { code: "SOPORTE", nombre: "Soporte", activo: true } });
    const media = await prisma.prioridad.create({ data: { code: "MEDIA", nombre: "Media", nivel: 2, activo: true } });
    await prisma.slaPolicy.create({ data: { code: "DEFAULT_24H", nombre: "General 24h", resolucionHoras: 24, proximoAVencerHoras: 4, activo: true } });
    return { soporteId: soporte.id, mediaId: media.id };
  }
  let roleSeq = 0;
  async function usuario(username: string, opts?: { autorizado?: boolean; activo?: boolean }): Promise<string> {
    const autorizado = opts?.autorizado ?? true;
    const roleName = autorizado ? "Soporte" : `Sin-${roleSeq++}`;
    const role = await prisma.role.upsert({ where: { name: roleName }, update: {}, create: { name: roleName, isSystem: true } });
    if (autorizado) {
      const perm = await prisma.permission.upsert({ where: { code: "tickets.gestionar" }, update: {}, create: { code: "tickets.gestionar" } });
      await prisma.rolePermission.upsert({ where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } }, update: {}, create: { roleId: role.id, permissionId: perm.id } });
    }
    const u = await prisma.user.create({ data: { username, name: username, passwordHash: "x", roleId: role.id, isActive: opts?.activo ?? true } });
    return u.id;
  }
  async function ticketAbierto(): Promise<string> {
    const colegioId = await colegio();
    const { soporteId, mediaId } = await catalogos();
    const { id } = await crearTicketCore(prisma, { colegioId, acuerdoId: null, asunto: "Falla", descripcion: null, categoriaId: soporteId, prioridadId: mediaId, creadoPorUserId: null });
    return id;
  }

  beforeEach(async () => {
    await truncateAll();
    roleSeq = 0;
  });
  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("tomar: autoasigna al usuario actual y pasa a ASIGNADO", async () => {
    const id = await ticketAbierto();
    const u = await usuario("sop1");
    await tomarCore(prisma, { id, userId: u, actorNombre: "sop1" });
    const t = await prisma.ticket.findUniqueOrThrow({ where: { id } });
    expect(t.estado).toBe("ASIGNADO");
    expect(t.asignadoUserId).toBe(u);
    expect(t.fechaAsignacion).not.toBeNull();
  });

  it("tomar es idempotente para el mismo usuario (no duplica eventos)", async () => {
    const id = await ticketAbierto();
    const u = await usuario("sop1");
    await tomarCore(prisma, { id, userId: u, actorNombre: "sop1" });
    await tomarCore(prisma, { id, userId: u, actorNombre: "sop1" });
    const eventos = await prisma.ticketEvento.count({ where: { ticketId: id, tipo: "ASIGNACION" } });
    expect(eventos).toBe(1);
  });

  it("tomar falla si ya está asignado a otra persona", async () => {
    const id = await ticketAbierto();
    const u1 = await usuario("sop1");
    const u2 = await usuario("sop2");
    await tomarCore(prisma, { id, userId: u1, actorNombre: "sop1" });
    await expect(tomarCore(prisma, { id, userId: u2, actorNombre: "sop2" })).rejects.toThrow();
  });

  it("dos usuarios toman el mismo ticket a la vez: solo uno gana", async () => {
    const id = await ticketAbierto();
    const u1 = await usuario("sop1");
    const u2 = await usuario("sop2");
    const results = await Promise.allSettled([
      tomarCore(prisma, { id, userId: u1, actorNombre: "sop1" }),
      tomarCore(prisma, { id, userId: u2, actorNombre: "sop2" }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const t = await prisma.ticket.findUniqueOrThrow({ where: { id } });
    expect([u1, u2]).toContain(t.asignadoUserId);
  });

  it("jefatura asigna a un responsable autorizado; rechaza inactivo y no autorizado", async () => {
    const id = await ticketAbierto();
    const valido = await usuario("ok");
    const inactivo = await usuario("inact", { activo: false });
    const noAutorizado = await usuario("noauth", { autorizado: false });

    await asignarCore(prisma, { id, asignadoUserId: valido, actorUserId: null, actorNombre: "jefe" });
    expect((await prisma.ticket.findUniqueOrThrow({ where: { id } })).asignadoUserId).toBe(valido);

    await expect(asignarCore(prisma, { id, asignadoUserId: inactivo, actorUserId: null, actorNombre: "jefe" })).rejects.toThrow();
    await expect(asignarCore(prisma, { id, asignadoUserId: noAutorizado, actorUserId: null, actorNombre: "jefe" })).rejects.toThrow();
  });

  it("retirar responsable devuelve el ticket a ABIERTO sin responsable", async () => {
    const id = await ticketAbierto();
    const u = await usuario("sop1");
    await tomarCore(prisma, { id, userId: u, actorNombre: "sop1" });
    await retirarAsignacionCore(prisma, { id, actorUserId: null, actorNombre: "jefe" });
    const t = await prisma.ticket.findUniqueOrThrow({ where: { id } });
    expect(t.estado).toBe("ABIERTO");
    expect(t.asignadoUserId).toBeNull();
  });

  it("un ticket RESUELTO es de solo lectura: no admite comentarios", async () => {
    const id = await ticketAbierto();
    const u = await usuario("sop1");
    await tomarCore(prisma, { id, userId: u, actorNombre: "sop1" });
    await iniciarCore(prisma, { id, actorUserId: u, actorNombre: "sop1" });
    await resolverCore(prisma, { id, nota: "Resuelto.", actorUserId: u, actorNombre: "sop1" });
    await expect(comentarCore(prisma, { id, comentario: "tarde", actorUserId: u, actorNombre: "sop1" })).rejects.toThrow();
  });

  it("reapertura exige motivo y registra el evento REAPERTURA", async () => {
    const id = await ticketAbierto();
    const u = await usuario("sop1");
    await tomarCore(prisma, { id, userId: u, actorNombre: "sop1" });
    await iniciarCore(prisma, { id, actorUserId: u, actorNombre: "sop1" });
    await resolverCore(prisma, { id, nota: "Resuelto.", actorUserId: u, actorNombre: "sop1" });

    await expect(reabrirCore(prisma, { id, motivo: "  ", actorUserId: null, actorNombre: "jefe" })).rejects.toThrow();
    await reabrirCore(prisma, { id, motivo: "El problema reapareció.", actorUserId: null, actorNombre: "jefe" });
    const t = await prisma.ticket.findUniqueOrThrow({ where: { id } });
    expect(t.estado).toBe("EN_PROGRESO");
    const reap = await prisma.ticketEvento.findFirst({ where: { ticketId: id, tipo: "REAPERTURA" } });
    expect(reap?.comentario).toBe("El problema reapareció.");
  });
});
