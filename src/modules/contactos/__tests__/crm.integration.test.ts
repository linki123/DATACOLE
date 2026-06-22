import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";

vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn(), requireUser: vi.fn(), requireRole: vi.fn() }));
import { crearContactoCore } from "@/modules/contactos/services/contacto-service";
import {
  agregarParticipanteContactoCore,
  agregarParticipanteUsuarioCore,
  actualizarReunionCore,
  crearReunionCore,
  realizarReunionCore,
} from "@/modules/reuniones/services/reunion-service";
import { cambiarEstadoAcuerdoCore, crearAcuerdoCore } from "@/modules/acuerdos/services/acuerdo-service";
import type { ContactoInput } from "@/modules/contactos/schemas/contacto-schema";

const suite = hasTestDb ? describe : describe.skip;

const contactoBase: ContactoInput = {
  nombres: "Ana",
  apellidos: "García",
  cargo: undefined,
  telefono: undefined,
  email: undefined,
  tipoContactoId: undefined,
  esPrincipal: false,
  observaciones: undefined,
  activo: true,
};

suite("CRM (contactos/reuniones/acuerdos) — integración", () => {
  const prisma = getTestPrisma();

  async function createColegio(nombre: string): Promise<string> {
    const c = await prisma.colegio.create({ data: { nombre, activo: true } });
    return c.id;
  }
  async function createUser(username: string, isActive = true): Promise<string> {
    const role = await prisma.role.upsert({ where: { name: "Asesor" }, update: {}, create: { code: "ASESOR", name: "Asesor", isSystem: true } });
    const u = await prisma.user.create({ data: { username, name: username, passwordHash: "x", roleId: role.id, isActive } });
    return u.id;
  }
  let modalidadSeq = 0;
  async function createModalidad(requiereUbicacion = false): Promise<string> {
    modalidadSeq += 1;
    const m = await prisma.modalidadReunion.create({ data: { code: `MOD_${modalidadSeq}`, nombre: "Modalidad", requiereUbicacion, activo: true } });
    return m.id;
  }

  beforeEach(async () => {
    await truncateAll();
  });
  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("rechaza un segundo contacto principal mientras exista uno activo", async () => {
    const colegioId = await createColegio("Colegio A");
    await crearContactoCore(prisma, { colegioId, data: { ...contactoBase, esPrincipal: true }, actorUserId: null });
    // Un segundo principal entra en conflicto (índice único parcial).
    await expect(
      crearContactoCore(prisma, { colegioId, data: { ...contactoBase, nombres: "Beto", esPrincipal: true }, actorUserId: null }),
    ).rejects.toThrow();
    const principales = await prisma.contacto.count({ where: { colegioId, esPrincipal: true, activo: true, deletedAt: null } });
    expect(principales).toBe(1);
  });

  it("conflicto concurrente: dos contactos principales a la vez → 1 ok, 1 rechazado", async () => {
    const colegioId = await createColegio("Colegio B");
    const results = await Promise.allSettled([
      crearContactoCore(prisma, { colegioId, data: { ...contactoBase, nombres: "Uno", esPrincipal: true }, actorUserId: null }),
      crearContactoCore(prisma, { colegioId, data: { ...contactoBase, nombres: "Dos", esPrincipal: true }, actorUserId: null }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect(await prisma.contacto.count({ where: { colegioId, esPrincipal: true, activo: true, deletedAt: null } })).toBe(1);
  });

  it("aislamiento: un asesor no gestiona contactos de colegios no asignados", async () => {
    const userId = await createUser("ases1");
    const profile = await prisma.asesorProfile.create({ data: { userId, maxColegios: 50 } });
    const colegioId = await createColegio("No asignado");
    await expect(
      crearContactoCore(prisma, { colegioId, data: contactoBase, actorUserId: userId, restrictToAsesorProfileId: profile.id }),
    ).rejects.toThrow();
  });

  it("reunión: requiere ubicación según modalidad; realiza con resultado; bloquea edición posterior", async () => {
    const colegioId = await createColegio("Colegio C");
    const modConUbic = await createModalidad(true);
    await expect(
      crearReunionCore(prisma, { colegioId, data: { colegioId, modalidadId: modConUbic, fecha: "2026-07-01T10:00", asunto: "Visita" }, actorUserId: null }),
    ).rejects.toThrow();

    const modSimple = await createModalidad(false);
    const { id } = await crearReunionCore(prisma, { colegioId, data: { colegioId, modalidadId: modSimple, fecha: "2026-07-01T10:00", asunto: "Llamada" }, actorUserId: null });
    await realizarReunionCore(prisma, { id, resultado: "Se acordaron acciones.", actorUserId: null });
    const reunion = await prisma.reunion.findUniqueOrThrow({ where: { id } });
    expect(reunion.estado).toBe("REALIZADA");
    // Ya no es programada → no editable.
    await expect(
      actualizarReunionCore(prisma, { id, data: { modalidadId: modSimple, fecha: "2026-07-02T10:00", asunto: "Otro" }, actorUserId: null }),
    ).rejects.toThrow();
  });

  it("participantes: integridad y unicidad; rechaza usuario inactivo y contacto de otro colegio", async () => {
    const colegioId = await createColegio("Colegio D");
    const otroColegio = await createColegio("Otro");
    const modSimple = await createModalidad(false);
    const { id } = await crearReunionCore(prisma, { colegioId, data: { colegioId, modalidadId: modSimple, fecha: "2026-07-01T10:00", asunto: "Reunión" }, actorUserId: null });

    const activo = await createUser("activo1", true);
    const inactivo = await createUser("inactivo1", false);
    await agregarParticipanteUsuarioCore(prisma, { reunionId: id, userId: activo, actorUserId: null });
    // Duplicado.
    await expect(agregarParticipanteUsuarioCore(prisma, { reunionId: id, userId: activo, actorUserId: null })).rejects.toThrow();
    // Inactivo.
    await expect(agregarParticipanteUsuarioCore(prisma, { reunionId: id, userId: inactivo, actorUserId: null })).rejects.toThrow();

    // Contacto del colegio correcto vs de otro colegio.
    const cOk = await crearContactoCore(prisma, { colegioId, data: contactoBase, actorUserId: null });
    const cOtro = await crearContactoCore(prisma, { colegioId: otroColegio, data: contactoBase, actorUserId: null });
    await agregarParticipanteContactoCore(prisma, { reunionId: id, contactoId: cOk.id, actorUserId: null });
    await expect(agregarParticipanteContactoCore(prisma, { reunionId: id, contactoId: cOtro.id, actorUserId: null })).rejects.toThrow();
  });

  it("acuerdo: hereda el colegio de la reunión y respeta su máquina de estados", async () => {
    const colegioId = await createColegio("Colegio E");
    const modSimple = await createModalidad(false);
    const { id: reunionId } = await crearReunionCore(prisma, { colegioId, data: { colegioId, modalidadId: modSimple, fecha: "2026-07-01T10:00", asunto: "Reunión" }, actorUserId: null });
    const { id: acuerdoId } = await crearAcuerdoCore(prisma, { reunionId, data: { reunionId, descripcion: "Compromiso", requiereTicket: false }, actorUserId: null });

    const acuerdo = await prisma.acuerdo.findUniqueOrThrow({ where: { id: acuerdoId } });
    expect(acuerdo.colegioId).toBe(colegioId);

    await cambiarEstadoAcuerdoCore(prisma, { id: acuerdoId, estado: "EN_PROGRESO", actorUserId: null });
    // Transición incompatible PENDIENTE→CUMPLIDO ya no aplica (está EN_PROGRESO); probar CUMPLIDO ok y luego inválida.
    await cambiarEstadoAcuerdoCore(prisma, { id: acuerdoId, estado: "CUMPLIDO", actorUserId: null });
    await expect(cambiarEstadoAcuerdoCore(prisma, { id: acuerdoId, estado: "EN_PROGRESO", actorUserId: null })).rejects.toThrow();
  });
});
