import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/permissions", () => ({
  requirePermission: vi.fn(async () => {
    throw new Error("GATE");
  }),
  requireUser: vi.fn(),
  requireRole: vi.fn(),
}));

import { requirePermission } from "@/lib/permissions";
import { actualizarPermisosRol, getRolesAdmin } from "@/modules/rbac/services/role-service";

describe("Roles: autorización en servidor", () => {
  beforeEach(() => vi.clearAllMocks());

  it("ver la administración de roles exige permisos.gestionar", async () => {
    await expect(getRolesAdmin()).rejects.toThrow();
    expect(requirePermission).toHaveBeenCalledWith("permisos.gestionar");
  });

  it("modificar permisos de un rol exige permisos.gestionar", async () => {
    await expect(actualizarPermisosRol("role-1", ["colegios.ver"])).rejects.toThrow();
    expect(requirePermission).toHaveBeenCalledWith("permisos.gestionar");
  });
});
