import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";

vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn(), requireUser: vi.fn(), requireRole: vi.fn() }));
import { generarAlertasCore } from "@/modules/alertas/services/generador-service";
import * as repo from "@/modules/alertas/repositories/alerta-repository";
import * as jobRepo from "@/modules/jobs/repositories/job-repository";
import type { TipoAlerta } from "@/modules/alertas/tipos";

const suite = hasTestDb ? describe : describe.skip;
const HORA = 3_600_000;

suite("Alertas / jobs — integración", () => {
  const prisma = getTestPrisma();

  async function seedRegla(tipo: TipoAlerta, anticipacionHoras: number | null) {
    await prisma.reglaAlerta.create({ data: { tipo, activa: true, anticipacionHoras, severidad: "ADVERTENCIA", orden: 0 } });
  }
  async function createSuperAdmin(username: string): Promise<string> {
    const perm = await prisma.permission.upsert({ where: { code: "configuracion.gestionar" }, update: {}, create: { code: "configuracion.gestionar" } });
    const role = await prisma.role.create({ data: { name: `Admin-${username}`, code: `ADM_${username}`, isSystem: true, permissions: { create: [{ permissionId: perm.id }] } } });
    const u = await prisma.user.create({ data: { username, name: username, passwordHash: "x", roleId: role.id, isActive: true } });
    return u.id;
  }
  async function createColegioConAsesor(nombre: string, asesorUser: string) {
    const colegio = await prisma.colegio.create({ data: { nombre, activo: true } });
    const role = await prisma.role.upsert({ where: { name: "Asesor" }, update: {}, create: { code: "ASESOR", name: "Asesor", isSystem: true } });
    const u = await prisma.user.create({ data: { username: asesorUser, name: asesorUser, passwordHash: "x", roleId: role.id, isActive: true } });
    const profile = await prisma.asesorProfile.create({ data: { userId: u.id, maxColegios: 50 } });
    await prisma.asignacionColegio.create({ data: { asesorProfileId: profile.id, colegioId: colegio.id, activo: true } });
    return { colegioId: colegio.id, asesorUserId: u.id, profileId: profile.id };
  }
  async function createTicket(colegioId: string, fechaLimite: Date, asignadoUserId: string | null): Promise<string> {
    const t = await prisma.ticket.create({
      data: { colegioId, asunto: "Falla", estado: "EN_PROGRESO", fechaLimite, asignadoUserId, slaSnapshot: { policyCode: "X", resolucionHoras: 24, proximoAVencerHoras: 4, primeraRespuestaHoras: null, prioridadCode: null, categoriaCode: null, fechaBaseISO: new Date().toISOString() } },
    });
    return t.id;
  }

  beforeEach(async () => {
    await truncateAll();
  });
  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("genera una alerta de ticket de resolución vencida (idempotente)", async () => {
    await seedRegla("TICKET_RESOLUCION_VENCIDA", null);
    await createSuperAdmin("admin1");
    const { colegioId } = await createColegioConAsesor("A", "ases_a");
    await createTicket(colegioId, new Date(Date.now() - HORA), null);

    await generarAlertasCore(prisma);
    await generarAlertasCore(prisma); // idempotente
    const alertas = await prisma.alerta.findMany({ where: { tipo: "TICKET_RESOLUCION_VENCIDA" } });
    expect(alertas).toHaveLength(1);
    expect(alertas[0].estado).toBe("ACTIVA");
  });

  it("dos ejecuciones concurrentes no duplican", async () => {
    await seedRegla("TICKET_RESOLUCION_VENCIDA", null);
    await createSuperAdmin("admin1");
    const { colegioId } = await createColegioConAsesor("B", "ases_b");
    await createTicket(colegioId, new Date(Date.now() - HORA), null);
    await Promise.allSettled([generarAlertasCore(prisma), generarAlertasCore(prisma)]);
    expect(await prisma.alerta.count({ where: { tipo: "TICKET_RESOLUCION_VENCIDA" } })).toBe(1);
  });

  it("resuelve los destinatarios (admin + asesor + responsable) y excluye inactivos", async () => {
    await seedRegla("TICKET_RESOLUCION_VENCIDA", null);
    const adminId = await createSuperAdmin("admin1");
    const { colegioId, asesorUserId } = await createColegioConAsesor("C", "ases_c");
    // Responsable activo del ticket.
    const role = await prisma.role.upsert({ where: { name: "Asesor" }, update: {}, create: { code: "ASESOR", name: "Asesor", isSystem: true } });
    const resp = await prisma.user.create({ data: { username: "resp_c", name: "resp_c", passwordHash: "x", roleId: role.id, isActive: true } });
    await prisma.user.create({ data: { username: "inactivo_c", name: "inactivo_c", passwordHash: "x", roleId: role.id, isActive: false } });
    await createTicket(colegioId, new Date(Date.now() - HORA), resp.id);

    await generarAlertasCore(prisma);
    const alerta = await prisma.alerta.findFirstOrThrow({ where: { tipo: "TICKET_RESOLUCION_VENCIDA" } });
    const dest = await prisma.alertaDestinatario.findMany({ where: { alertaId: alerta.id, activo: true }, select: { userId: true } });
    const ids = dest.map((d) => d.userId).sort();
    expect(ids).toEqual([adminId, asesorUserId, resp.id].sort());
  });

  it("cambia la fecha límite: resuelve la anterior y crea una nueva", async () => {
    await seedRegla("TICKET_RESOLUCION_VENCIDA", null);
    await createSuperAdmin("admin1");
    const { colegioId } = await createColegioConAsesor("D", "ases_d");
    const ticketId = await createTicket(colegioId, new Date(Date.now() - 2 * HORA), null);
    await generarAlertasCore(prisma);
    const primera = await prisma.alerta.findFirstOrThrow({ where: { tipo: "TICKET_RESOLUCION_VENCIDA" } });

    await prisma.ticket.update({ where: { id: ticketId }, data: { fechaLimite: new Date(Date.now() - HORA) } });
    await generarAlertasCore(prisma);

    const refrescada = await prisma.alerta.findUniqueOrThrow({ where: { id: primera.id } });
    expect(refrescada.estado).toBe("RESUELTA");
    const activas = await prisma.alerta.findMany({ where: { tipo: "TICKET_RESOLUCION_VENCIDA", estado: "ACTIVA" } });
    expect(activas).toHaveLength(1);
    expect(activas[0].id).not.toBe(primera.id);
  });

  it("resuelve cuando desaparece la condición y reactiva si vuelve (misma clave)", async () => {
    await seedRegla("TICKET_SIN_RESPONSABLE", null);
    await createSuperAdmin("admin1");
    const { colegioId } = await createColegioConAsesor("E", "ases_e");
    const ticketId = await createTicket(colegioId, new Date(Date.now() + 24 * HORA), null); // sin responsable
    await generarAlertasCore(prisma);
    const alerta = await prisma.alerta.findFirstOrThrow({ where: { tipo: "TICKET_SIN_RESPONSABLE" } });
    expect(alerta.estado).toBe("ACTIVA");

    // Asignar responsable → la condición desaparece → resuelta.
    const role = await prisma.role.findFirstOrThrow({ where: { name: "Asesor" } });
    const u = await prisma.user.create({ data: { username: "asig_e", name: "asig_e", passwordHash: "x", roleId: role.id, isActive: true } });
    await prisma.ticket.update({ where: { id: ticketId }, data: { asignadoUserId: u.id } });
    await generarAlertasCore(prisma);
    expect((await prisma.alerta.findUniqueOrThrow({ where: { id: alerta.id } })).estado).toBe("RESUELTA");

    // Quitar responsable → reaparece con la misma clave → reactivada.
    await prisma.ticket.update({ where: { id: ticketId }, data: { asignadoUserId: null } });
    await generarAlertasCore(prisma);
    const reactivada = await prisma.alerta.findUniqueOrThrow({ where: { id: alerta.id } });
    expect(reactivada.estado).toBe("ACTIVA");
    expect(reactivada.resolvedAt).toBeNull();
  });

  it("al cambiar de asesor, retira al anterior conservando su historial", async () => {
    await seedRegla("TICKET_RESOLUCION_VENCIDA", null);
    await createSuperAdmin("admin1");
    const { colegioId, profileId, asesorUserId } = await createColegioConAsesor("F", "ases_f1");
    await createTicket(colegioId, new Date(Date.now() - HORA), null);
    await generarAlertasCore(prisma);
    const alerta = await prisma.alerta.findFirstOrThrow({ where: { tipo: "TICKET_RESOLUCION_VENCIDA" } });
    expect(await prisma.alertaDestinatario.count({ where: { alertaId: alerta.id, userId: asesorUserId, activo: true } })).toBe(1);

    // Reasignar el colegio a otro asesor.
    await prisma.asignacionColegio.updateMany({ where: { colegioId, asesorProfileId: profileId }, data: { activo: false } });
    const role = await prisma.role.findFirstOrThrow({ where: { name: "Asesor" } });
    const u2 = await prisma.user.create({ data: { username: "ases_f2", name: "ases_f2", passwordHash: "x", roleId: role.id, isActive: true } });
    const p2 = await prisma.asesorProfile.create({ data: { userId: u2.id, maxColegios: 50 } });
    await prisma.asignacionColegio.create({ data: { asesorProfileId: p2.id, colegioId, activo: true } });

    await generarAlertasCore(prisma);
    const anterior = await prisma.alertaDestinatario.findFirstOrThrow({ where: { alertaId: alerta.id, userId: asesorUserId } });
    expect(anterior.activo).toBe(false); // retirado, pero la fila (historial) permanece
    expect(anterior.retiradoEn).not.toBeNull();
    expect(await prisma.alertaDestinatario.count({ where: { alertaId: alerta.id, userId: u2.id, activo: true } })).toBe(1);
  });

  it("acciones personales condicionales y por usuario", async () => {
    await seedRegla("TICKET_RESOLUCION_VENCIDA", null);
    const adminId = await createSuperAdmin("admin1");
    const { colegioId } = await createColegioConAsesor("G", "ases_g");
    await createTicket(colegioId, new Date(Date.now() - HORA), null);
    await generarAlertasCore(prisma);
    const alerta = await prisma.alerta.findFirstOrThrow({ where: { tipo: "TICKET_RESOLUCION_VENCIDA" } });

    expect(await repo.marcarLeida(prisma, alerta.id, adminId)).toBe(1);
    expect(await repo.marcarLeida(prisma, alerta.id, adminId)).toBe(0); // ya no estaba NO_LEIDA
    expect(await repo.contarNoLeidas(adminId, prisma)).toBe(0);
    expect(await repo.descartar(prisma, alerta.id, adminId)).toBe(1);
    // marcarTodas de otro usuario no afecta a este destinatario.
    const { asesorUserId } = await createColegioConAsesor("G2", "ases_g2");
    await repo.marcarTodasLeidas(prisma, asesorUserId);
    expect((await prisma.alertaDestinatario.findFirstOrThrow({ where: { alertaId: alerta.id, userId: adminId } })).estadoPersonal).toBe("DESCARTADA");
  });

  it("JobLock: lease exclusivo, recuperable por expiración y liberable por token", async () => {
    const futuro = new Date(Date.now() + 5 * 60_000);
    expect(await jobRepo.adquirirLock(prisma, "ALERTAS", "tok1", futuro)).toBe(true);
    expect(await jobRepo.adquirirLock(prisma, "ALERTAS", "tok2", futuro)).toBe(false); // ya tomado y vigente
    // Simular expiración.
    await prisma.jobLock.update({ where: { jobCode: "ALERTAS" }, data: { lockedUntil: new Date(Date.now() - 1000) } });
    expect(await jobRepo.adquirirLock(prisma, "ALERTAS", "tok3", futuro)).toBe(true); // recuperado
    await jobRepo.liberarLock(prisma, "ALERTAS", "tok3");
    expect(await prisma.jobLock.count({ where: { jobCode: "ALERTAS" } })).toBe(0);
  });
});
