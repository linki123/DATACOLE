import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcrypt";
import {
  disconnectTestPrisma,
  getTestPrisma,
  hasTestDb,
  truncateAll,
} from "@/test/integration-db";

// Las pruebas usan los núcleos `*Core` (sin autorización). Se corta la cadena de
// importación de Auth.js (next-auth → next/server) que no resuelve en Vitest.
vi.mock("@/lib/permissions", () => ({
  requirePermission: vi.fn(),
  requireUser: vi.fn(),
  requireRole: vi.fn(),
}));
import {
  assignColegioCore,
  unassignColegioCore,
} from "@/modules/asignaciones/services/asignacion-service";
import * as colegioRepo from "@/modules/colegios/repositories/colegio-repository";

// Se omiten si no hay TEST_DATABASE_URL (base de pruebas dedicada).
const suite = hasTestDb ? describe : describe.skip;

suite("Asignaciones — integración con PostgreSQL", () => {
  const prisma = getTestPrisma();

  async function createRoleAsesor(): Promise<string> {
    const role = await prisma.role.create({ data: { code: "ASESOR", name: "Asesor", isSystem: true } });
    return role.id;
  }

  async function createAsesor(roleId: string, username: string, maxColegios = 50): Promise<string> {
    const passwordHash = await bcrypt.hash("contrasena-test-1234", 4);
    const user = await prisma.user.create({
      data: { username, name: username, passwordHash, roleId, isActive: true },
    });
    const profile = await prisma.asesorProfile.create({ data: { userId: user.id, maxColegios } });
    return profile.id;
  }

  async function createColegio(nombre: string): Promise<string> {
    const colegio = await prisma.colegio.create({ data: { nombre, activo: true } });
    return colegio.id;
  }

  beforeEach(async () => {
    await truncateAll();
  });

  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("dos asesores compiten por el mismo colegio → 1 ok, 1 rechazado", async () => {
    const roleId = await createRoleAsesor();
    const p1 = await createAsesor(roleId, "ases1");
    const p2 = await createAsesor(roleId, "ases2");
    const colegioId = await createColegio("Colegio A");

    const results = await Promise.allSettled([
      assignColegioCore(prisma, { asesorProfileId: p1, colegioId, actorUserId: null }),
      assignColegioCore(prisma, { asesorProfileId: p2, colegioId, actorUserId: null }),
    ]);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    const activas = await prisma.asignacionColegio.count({
      where: { colegioId, activo: true, deletedAt: null },
    });
    expect(activas).toBe(1);
  });

  it("dos colegios por el último cupo (maxColegios=1) → 1 ok, 1 rechazado", async () => {
    const roleId = await createRoleAsesor();
    const profileId = await createAsesor(roleId, "ases1", 1);
    const c1 = await createColegio("Colegio 1");
    const c2 = await createColegio("Colegio 2");

    const results = await Promise.allSettled([
      assignColegioCore(prisma, { asesorProfileId: profileId, colegioId: c1, actorUserId: null }),
      assignColegioCore(prisma, { asesorProfileId: profileId, colegioId: c2, actorUserId: null }),
    ]);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    const activas = await prisma.asignacionColegio.count({
      where: { asesorProfileId: profileId, activo: true, deletedAt: null },
    });
    expect(activas).toBe(1);
  });

  it("desasignar y reasignar conserva el historial", async () => {
    const roleId = await createRoleAsesor();
    const profileId = await createAsesor(roleId, "ases1");
    const colegioId = await createColegio("Colegio A");

    const a1 = await assignColegioCore(prisma, { asesorProfileId: profileId, colegioId, actorUserId: null });
    await unassignColegioCore(prisma, { asignacionId: a1.id, actorUserId: null });
    const a2 = await assignColegioCore(prisma, { asesorProfileId: profileId, colegioId, actorUserId: null });

    expect(a2.id).not.toBe(a1.id);
    expect(await prisma.asignacionColegio.count({ where: { colegioId } })).toBe(2);
    expect(await prisma.asignacionColegio.count({ where: { colegioId, activo: true } })).toBe(1);
  });

  it("aislamiento: el repositorio restringe a los colegios del perfil", async () => {
    const roleId = await createRoleAsesor();
    const profileId = await createAsesor(roleId, "ases1");
    const asignado = await createColegio("Asignado");
    const noAsignado = await createColegio("No asignado");
    await assignColegioCore(prisma, { asesorProfileId: profileId, colegioId: asignado, actorUserId: null });

    const { items } = await colegioRepo.listColegios({}, { page: 1, pageSize: 20 }, prisma, {
      restrictToAsesorProfileId: profileId,
    });
    expect(items.map((i) => i.id)).toEqual([asignado]);

    expect(
      await colegioRepo.findColegioDetail(noAsignado, prisma, { restrictToAsesorProfileId: profileId }),
    ).toBeNull();
    expect(
      await colegioRepo.findColegioDetail(asignado, prisma, { restrictToAsesorProfileId: profileId }),
    ).not.toBeNull();
  });
});
