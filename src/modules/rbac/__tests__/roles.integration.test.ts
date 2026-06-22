import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";

let actorId = "tester";
vi.mock("@/lib/permissions", () => ({
  requirePermission: vi.fn(async () => ({ id: actorId, role: { code: "JEFE_SISTEMAS", permissions: ["permisos.gestionar", "configuracion.gestionar"] } })),
  requireUser: vi.fn(),
  requireRole: vi.fn(),
}));
import { actualizarPermisosRol, getRolesAdmin } from "@/modules/rbac/services/role-service";

const suite = hasTestDb ? describe : describe.skip;

suite("Roles y permisos — integración", () => {
  const prisma = getTestPrisma();

  async function seedPermisos(codes: string[]): Promise<void> {
    for (const code of codes) await prisma.permission.create({ data: { code, description: code } });
  }
  async function seedRol(code: string, name: string, permisos: string[], isSystem = false): Promise<string> {
    const role = await prisma.role.create({ data: { code, name, isSystem } });
    const perms = await prisma.permission.findMany({ where: { code: { in: permisos } }, select: { id: true } });
    for (const p of perms) await prisma.rolePermission.create({ data: { roleId: role.id, permissionId: p.id } });
    return role.id;
  }
  async function seedUsuarioActivo(username: string, roleId: string): Promise<string> {
    const u = await prisma.user.create({ data: { id: username, username, name: username, passwordHash: "x", roleId, isActive: true } });
    return u.id;
  }
  function permisosDe(roleId: string) {
    return prisma.rolePermission.findMany({ where: { roleId }, select: { permission: { select: { code: true } } } }).then((r) => r.map((x) => x.permission.code).sort());
  }

  beforeEach(async () => {
    await truncateAll();
    actorId = "tester";
  });
  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("getRolesAdmin agrupa permisos por módulo", async () => {
    await seedPermisos(["colegios.ver", "colegios.crear", "tickets.ver"]);
    await seedRol("X", "Rol X", ["colegios.ver"]);
    const data = await getRolesAdmin(prisma);
    expect(data.permisos.find((p) => p.code === "colegios.crear")?.modulo).toBe("colegios");
    expect(data.roles.find((r) => r.code === "X")?.permisos).toContain("colegios.ver");
  });

  it("un jefe autorizado modifica los permisos de un rol (auditoría before/after)", async () => {
    await seedPermisos(["colegios.ver", "colegios.crear", "configuracion.gestionar", "permisos.gestionar"]);
    const adminRole = await seedRol("JEFE", "Jefe", ["configuracion.gestionar", "permisos.gestionar"], true);
    await seedUsuarioActivo("tester", adminRole);
    const rolId = await seedRol("OPER", "Operador", ["colegios.ver"]);

    await actualizarPermisosRol(rolId, ["colegios.ver", "colegios.crear"], prisma);
    expect(await permisosDe(rolId)).toEqual(["colegios.crear", "colegios.ver"]);

    const audit = await prisma.auditLog.findFirst({ where: { entity: "RolePermission", entityId: rolId }, orderBy: { createdAt: "desc" } });
    expect(audit).not.toBeNull();
    expect(audit?.action).toBe("UPDATE");
  });

  it("rechaza códigos de permiso inexistentes (no inventa permisos)", async () => {
    await seedPermisos(["colegios.ver"]);
    const rolId = await seedRol("OPER", "Operador", ["colegios.ver"]);
    await expect(actualizarPermisosRol(rolId, ["colegios.ver", "permiso.inventado"], prisma)).rejects.toThrow();
  });

  it("protege al último super administrador (no se puede retirar configuracion.gestionar)", async () => {
    await seedPermisos(["configuracion.gestionar", "permisos.gestionar"]);
    const adminRole = await seedRol("JEFE", "Jefe", ["configuracion.gestionar", "permisos.gestionar"], true);
    await seedUsuarioActivo("tester", adminRole);
    // Es el único rol con super admin → retirarlo debe fallar.
    await expect(actualizarPermisosRol(adminRole, ["permisos.gestionar"], prisma)).rejects.toThrow();
    // El permiso sigue intacto.
    expect(await permisosDe(adminRole)).toContain("configuracion.gestionar");
  });

  it("permite retirar el super admin de un rol si OTRO usuario activo lo conserva", async () => {
    await seedPermisos(["configuracion.gestionar", "permisos.gestionar", "colegios.ver"]);
    const jefeA = await seedRol("JEFE_A", "Jefe A", ["configuracion.gestionar", "permisos.gestionar"], true);
    const jefeB = await seedRol("JEFE_B", "Jefe B", ["configuracion.gestionar", "permisos.gestionar"], true);
    await seedUsuarioActivo("tester", jefeA);
    await seedUsuarioActivo("otro", jefeB);
    // jefeB pierde super admin, pero jefeA (con usuario activo) lo conserva → permitido.
    await actualizarPermisosRol(jefeB, ["colegios.ver"], prisma);
    expect(await permisosDe(jefeB)).toEqual(["colegios.ver"]);
  });
});
