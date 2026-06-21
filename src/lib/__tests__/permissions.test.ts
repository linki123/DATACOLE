import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotAuthenticatedError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { requirePermission, requireRole, requireUser } from "@/lib/permissions";

vi.mock("@/lib/session", () => ({ getSessionUser: vi.fn() }));

const mockedGetSessionUser = vi.mocked(getSessionUser);

const user: CurrentUser = {
  id: "u1",
  username: "alexis",
  name: "Alexis",
  isActive: true,
  role: { id: "r1", code: "ASESOR", name: "Asesor", permissions: ["colegios.ver"] },
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("permissions", () => {
  it("requireUser lanza NotAuthenticatedError sin sesión", async () => {
    mockedGetSessionUser.mockResolvedValue(null);
    await expect(requireUser()).rejects.toBeInstanceOf(NotAuthenticatedError);
  });

  it("requireUser devuelve el usuario con sesión", async () => {
    mockedGetSessionUser.mockResolvedValue(user);
    await expect(requireUser()).resolves.toEqual(user);
  });

  it("requirePermission permite cuando el permiso está presente", async () => {
    mockedGetSessionUser.mockResolvedValue(user);
    await expect(requirePermission("colegios.ver")).resolves.toEqual(user);
  });

  it("requirePermission lanza ForbiddenError cuando falta el permiso", async () => {
    mockedGetSessionUser.mockResolvedValue(user);
    await expect(requirePermission("colegios.crear")).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("requireRole lanza ForbiddenError con rol distinto", async () => {
    mockedGetSessionUser.mockResolvedValue(user);
    await expect(requireRole("JEFE_SISTEMAS")).rejects.toBeInstanceOf(ForbiddenError);
  });
});
