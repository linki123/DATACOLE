import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";

vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn(), requireUser: vi.fn(), requireRole: vi.fn() }));
import {
  cancelarReunionCore,
  confirmarReunionCore,
  crearEventoCalendarioCore,
  realizarReunionCore,
  reprogramarReunionCore,
} from "@/modules/reuniones/services/reunion-service";
import * as metrica from "@/modules/metas/repositories/metrica-repository";

const suite = hasTestDb ? describe : describe.skip;
const rangoAmplio = { inicio: new Date("2020-01-01T00:00:00Z"), fin: new Date("2100-01-01T00:00:00Z") };

suite("Flujo de reuniones M17", () => {
  const prisma = getTestPrisma();

  async function setup() {
    // Usuario real "u1" para satisfacer las FK (responsable de reunión + auditoría).
    const role = await prisma.role.create({ data: { code: "R-flujo", name: "Asesor flujo", isSystem: false } });
    await prisma.user.create({ data: { id: "u1", username: "u1-flujo", name: "U1", passwordHash: "x", roleId: role.id, isActive: true } });
    const colegio = await prisma.colegio.create({ data: { nombre: `C-${Math.random()}`, activo: true } });
    const otro = await prisma.colegio.create({ data: { nombre: `O-${Math.random()}`, activo: true } });
    const diag = await prisma.diagnostico.create({ data: { colegioId: colegio.id, estado: "FINALIZADO", escalaSnapshot: [], valorMaximoEscala: 4, finalizadoAt: new Date() } });
    const plan = await prisma.planRecuperacion.create({ data: { colegioId: colegio.id, diagnosticoId: diag.id, estado: "EN_PROGRESO", vigente: true } });
    const inds = [];
    for (let i = 0; i < 3; i++) inds.push((await prisma.planInduccion.create({ data: { planId: plan.id, code: `I${i}`, nombre: `Ind ${i}` } })).id);
    // Inducción de OTRO colegio (para validar rechazo).
    const diagO = await prisma.diagnostico.create({ data: { colegioId: otro.id, estado: "FINALIZADO", escalaSnapshot: [], valorMaximoEscala: 4, finalizadoAt: new Date() } });
    const planO = await prisma.planRecuperacion.create({ data: { colegioId: otro.id, diagnosticoId: diagO.id, estado: "EN_PROGRESO", vigente: true } });
    const indOtro = (await prisma.planInduccion.create({ data: { planId: planO.id, code: "X", nombre: "Ajena" } })).id;
    return { colegio: colegio.id, plan: plan.id, inds, indOtro };
  }

  async function crearReunion(s: { colegio: string; inds: string[] }, fecha: string, inducciones: string[] = s.inds): Promise<string> {
    const { ids } = await crearEventoCalendarioCore(prisma, {
      colegioId: s.colegio,
      titulo: "Reunión",
      fecha,
      planInduccionIds: inducciones,
      asignadosUserIds: ["u1"],
      creadorUserId: "u1",
    });
    return ids[0];
  }

  beforeEach(async () => {
    await truncateAll();
  });
  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("una reunión con 3 inducciones cuenta como 1 y rechaza inducciones de otro colegio", async () => {
    const s = await setup();
    await expect(crearReunion(s, "2026-06-25T16:00:00Z", [...s.inds, s.indOtro])).rejects.toThrow(); // inducción ajena
    const reunionId = await crearReunion(s, "2026-06-25T16:00:00Z");
    expect(await prisma.reunionInduccion.count({ where: { reunionId } })).toBe(3);
    const agendadas = await metrica.reunionesAgendadas({ db: prisma, rango: rangoAmplio, userId: "u1" });
    expect(agendadas).toBe(1); // 1 reunión, no 3
  });

  it("confirmar → realizar; transiciones inválidas se rechazan", async () => {
    const s = await setup();
    const reunionId = await crearReunion(s, "2026-06-25T16:00:00Z");

    await confirmarReunionCore(prisma, { id: reunionId, actorUserId: "u1" });
    expect((await prisma.reunion.findUniqueOrThrow({ where: { id: reunionId } })).estado).toBe("CONFIRMADA");
    await realizarReunionCore(prisma, { id: reunionId, resultado: "Hecho", actorUserId: "u1" });
    expect((await prisma.reunion.findUniqueOrThrow({ where: { id: reunionId } })).estado).toBe("REALIZADA");
    // Una realizada no puede confirmarse de nuevo.
    await expect(confirmarReunionCore(prisma, { id: reunionId, actorUserId: "u1" })).rejects.toThrow();
  });

  it("reprogramar conserva la fecha anterior en el historial y exige motivo", async () => {
    const s = await setup();
    const reunionId = await crearReunion(s, "2026-06-25T16:00:00Z");
    const fechaAnterior = (await prisma.reunion.findUniqueOrThrow({ where: { id: reunionId } })).fecha;

    await expect(reprogramarReunionCore(prisma, { id: reunionId, fechaNueva: "2026-06-30T16:00:00Z", motivo: "", actorUserId: "u1" })).rejects.toThrow();
    await reprogramarReunionCore(prisma, { id: reunionId, fechaNueva: "2026-06-30T16:00:00Z", motivo: "El colegio pidió cambio", actorUserId: "u1" });

    const hist = await prisma.reunionReprogramacion.findFirstOrThrow({ where: { reunionId } });
    expect(hist.fechaAnterior.getTime()).toBe(fechaAnterior.getTime()); // conserva la anterior
    const r = await prisma.reunion.findUniqueOrThrow({ where: { id: reunionId } });
    expect(r.estado).toBe("PROGRAMADA"); // vuelve al flujo programado
    expect(r.fecha.toISOString()).toBe(new Date("2026-06-30T16:00:00Z").toISOString());
  });

  it("una reunión CANCELADA no puede realizarse", async () => {
    const s = await setup();
    const reunionId = await crearReunion(s, "2026-06-25T16:00:00Z");
    await cancelarReunionCore(prisma, { id: reunionId, motivo: "No disponible", actorUserId: "u1" });
    await expect(realizarReunionCore(prisma, { id: reunionId, resultado: "x", actorUserId: "u1" })).rejects.toThrow();
  });

  it("crear reuniones NO incrementa las revisiones a colegios (fuente: RevisionColegio)", async () => {
    const s = await setup();
    await crearReunion(s, "2026-06-25T16:00:00Z");
    await crearReunion(s, "2026-06-26T16:00:00Z");
    // Las reuniones no son revisiones: la métrica de revisiones se alimenta solo de RevisionColegio.
    expect(await metrica.revisionesColegios({ db: prisma, rango: rangoAmplio, userId: "u1" })).toBe(0);
  });
});
