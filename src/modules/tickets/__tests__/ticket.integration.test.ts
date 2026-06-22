import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";

vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn(), requireUser: vi.fn(), requireRole: vi.fn() }));
import {
  asignarCore,
  cerrarCore,
  crearTicketCore,
  iniciarCore,
  resolverCore,
} from "@/modules/tickets/services/ticket-service";
import { crearAcuerdoCore } from "@/modules/acuerdos/services/acuerdo-service";
import * as ticketRepo from "@/modules/tickets/repositories/ticket-repository";

const suite = hasTestDb ? describe : describe.skip;

suite("Tickets / SLA — integración", () => {
  const prisma = getTestPrisma();

  async function createColegio(nombre: string): Promise<string> {
    const c = await prisma.colegio.create({ data: { nombre, activo: true } });
    return c.id;
  }
  async function createUser(username: string, isActive = true): Promise<string> {
    const role = await prisma.role.upsert({ where: { name: "Asesor" }, update: {}, create: { code: "ASESOR", name: "Asesor", isSystem: true } });
    // El rol debe estar autorizado para atender tickets (asignarCore valida al responsable).
    const perm = await prisma.permission.upsert({ where: { code: "tickets.gestionar" }, update: {}, create: { code: "tickets.gestionar" } });
    await prisma.rolePermission.upsert({ where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } }, update: {}, create: { roleId: role.id, permissionId: perm.id } });
    const u = await prisma.user.create({ data: { username, name: username, passwordHash: "x", roleId: role.id, isActive } });
    return u.id;
  }
  async function seedCatalogs(opts?: { conAcuerdo?: boolean }) {
    const soporte = await prisma.categoriaTicket.create({ data: { code: "SOPORTE", nombre: "Soporte", activo: true } });
    if (opts?.conAcuerdo !== false) await prisma.categoriaTicket.create({ data: { code: "ACUERDO", nombre: "Acuerdo", activo: true } });
    const media = await prisma.prioridad.create({ data: { code: "MEDIA", nombre: "Media", nivel: 2, activo: true } });
    await prisma.slaPolicy.create({ data: { code: "DEFAULT_24H", nombre: "General 24h", resolucionHoras: 24, proximoAVencerHoras: 4, activo: true } });
    return { soporteId: soporte.id, mediaId: media.id };
  }
  function ticketInput(colegioId: string, categoriaId: string, prioridadId: string) {
    return { colegioId, acuerdoId: null, asunto: "Falla", descripcion: null, categoriaId, prioridadId, creadoPorUserId: null };
  }

  beforeEach(async () => {
    await truncateAll();
  });
  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("crea un ticket resolviendo la política SLA y congela el snapshot", async () => {
    const colegioId = await createColegio("A");
    const { soporteId, mediaId } = await seedCatalogs();
    const { id } = await crearTicketCore(prisma, ticketInput(colegioId, soporteId, mediaId));
    const t = await prisma.ticket.findUniqueOrThrow({ where: { id } });
    expect(t.estado).toBe("ABIERTO");
    const snap = t.slaSnapshot as { resolucionHoras: number; policyCode: string };
    expect(snap.resolucionHoras).toBe(24);
    expect(snap.policyCode).toBe("DEFAULT_24H");
  });

  it("rechaza la creación si no hay política SLA aplicable", async () => {
    const colegioId = await createColegio("B");
    const soporte = await prisma.categoriaTicket.create({ data: { code: "SOPORTE", nombre: "Soporte", activo: true } });
    const media = await prisma.prioridad.create({ data: { code: "MEDIA", nombre: "Media", activo: true } });
    // Sin SlaPolicy activa.
    await expect(crearTicketCore(prisma, ticketInput(colegioId, soporte.id, media.id))).rejects.toThrow();
  });

  it("respeta la máquina de estados (asignar→iniciar→resolver→cerrar) y rechaza saltos", async () => {
    const colegioId = await createColegio("C");
    const { soporteId, mediaId } = await seedCatalogs();
    const userId = await createUser("resp1");
    const { id } = await crearTicketCore(prisma, ticketInput(colegioId, soporteId, mediaId));

    await expect(resolverCore(prisma, { id, nota: "x", actorUserId: null, actorNombre: null })).rejects.toThrow(); // ABIERTO→RESUELTO inválido
    await asignarCore(prisma, { id, asignadoUserId: userId, actorUserId: null, actorNombre: null });
    await iniciarCore(prisma, { id, actorUserId: userId, actorNombre: "resp1" });
    const enProg = await prisma.ticket.findUniqueOrThrow({ where: { id } });
    expect(enProg.estado).toBe("EN_PROGRESO");
    expect(enProg.fechaPrimeraRespuesta).not.toBeNull(); // primera respuesta al iniciar

    await resolverCore(prisma, { id, nota: "Resuelto con evidencia.", actorUserId: userId, actorNombre: "resp1" });
    await expect(resolverCore(prisma, { id, nota: "otra", actorUserId: userId, actorNombre: "resp1" })).rejects.toThrow(); // doble resolución
    await cerrarCore(prisma, { id, actorUserId: null, actorNombre: null });
    const cerrado = await prisma.ticket.findUniqueOrThrow({ where: { id } });
    expect(cerrado.estado).toBe("CERRADO");
    expect(cerrado.fechaResolucion).not.toBeNull();
  });

  it("rechaza resolver sin nota", async () => {
    const colegioId = await createColegio("D");
    const { soporteId, mediaId } = await seedCatalogs();
    const userId = await createUser("resp2");
    const { id } = await crearTicketCore(prisma, ticketInput(colegioId, soporteId, mediaId));
    await asignarCore(prisma, { id, asignadoUserId: userId, actorUserId: null, actorNombre: null });
    await iniciarCore(prisma, { id, actorUserId: userId, actorNombre: null });
    await expect(resolverCore(prisma, { id, nota: "   ", actorUserId: userId, actorNombre: null })).rejects.toThrow();
  });

  it("acuerdo→ticket atómico: requiereTicket genera exactamente un ticket vinculado", async () => {
    const colegioId = await createColegio("E");
    await seedCatalogs();
    const reunion = await prisma.reunion.create({ data: { colegioId, fecha: new Date(), asunto: "R" } });
    const { id: acuerdoId } = await crearAcuerdoCore(prisma, { reunionId: reunion.id, data: { reunionId: reunion.id, descripcion: "Compromiso", requiereTicket: true }, actorUserId: null });
    const tickets = await prisma.ticket.findMany({ where: { acuerdoId, deletedAt: null } });
    expect(tickets).toHaveLength(1);
  });

  it("rollback completo si falla la creación del ticket desde un acuerdo", async () => {
    const colegioId = await createColegio("F");
    await seedCatalogs({ conAcuerdo: false }); // sin categoría ACUERDO → la generación falla
    const reunion = await prisma.reunion.create({ data: { colegioId, fecha: new Date(), asunto: "R" } });
    await expect(
      crearAcuerdoCore(prisma, { reunionId: reunion.id, data: { reunionId: reunion.id, descripcion: "Compromiso", requiereTicket: true }, actorUserId: null }),
    ).rejects.toThrow();
    expect(await prisma.acuerdo.count({ where: { reunionId: reunion.id } })).toBe(0);
  });

  it("dos intentos concurrentes de ticket para el mismo acuerdo → un solo ticket", async () => {
    const colegioId = await createColegio("G");
    const { soporteId, mediaId } = await seedCatalogs();
    const reunion = await prisma.reunion.create({ data: { colegioId, fecha: new Date(), asunto: "R" } });
    const acuerdo = await prisma.acuerdo.create({ data: { reunionId: reunion.id, colegioId, descripcion: "C", requiereTicket: true } });
    const input = { colegioId, acuerdoId: acuerdo.id, asunto: "T", descripcion: null, categoriaId: soporteId, prioridadId: mediaId, creadoPorUserId: null };
    await Promise.allSettled([crearTicketCore(prisma, input), crearTicketCore(prisma, input)]);
    expect(await prisma.ticket.count({ where: { acuerdoId: acuerdo.id, deletedAt: null } })).toBe(1);
  });

  it("snapshot SLA inmutable ante cambios de configuración", async () => {
    const colegioId = await createColegio("H");
    const { soporteId, mediaId } = await seedCatalogs();
    const { id } = await crearTicketCore(prisma, ticketInput(colegioId, soporteId, mediaId));
    await prisma.slaPolicy.updateMany({ where: { code: "DEFAULT_24H" }, data: { resolucionHoras: 99 } });
    const t = await prisma.ticket.findUniqueOrThrow({ where: { id } });
    expect((t.slaSnapshot as { resolucionHoras: number }).resolucionHoras).toBe(24);
  });

  it("filtro SLA 'VENCIDO' se ejecuta en el servidor sobre fechas persistidas", async () => {
    const colegioId = await createColegio("I");
    const { soporteId, mediaId } = await seedCatalogs();
    const vencido = await crearTicketCore(prisma, ticketInput(colegioId, soporteId, mediaId));
    await crearTicketCore(prisma, ticketInput(colegioId, soporteId, mediaId)); // fresco (en plazo)
    await prisma.ticket.update({ where: { id: vencido.id }, data: { fechaLimite: new Date(Date.now() - 3_600_000) } });
    const { items } = await ticketRepo.list({ sla: "VENCIDO" }, { page: 1, pageSize: 20 }, prisma);
    expect(items.map((i) => i.id)).toEqual([vencido.id]);
  });

  it("aislamiento: un asesor no crea tickets en colegios no asignados", async () => {
    const colegioId = await createColegio("J");
    const { soporteId, mediaId } = await seedCatalogs();
    const userId = await createUser("ases9");
    const profile = await prisma.asesorProfile.create({ data: { userId, maxColegios: 50 } });
    await expect(
      crearTicketCore(prisma, { ...ticketInput(colegioId, soporteId, mediaId), creadoPorUserId: userId, restrictToAsesorProfileId: profile.id }),
    ).rejects.toThrow();
  });
});
