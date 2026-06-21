import { describe, expect, it } from "vitest";
import { hasPermission, hasRole, type CurrentUser } from "@/lib/rbac";

const user: CurrentUser = {
  id: "u1",
  username: "alexis",
  name: "Alexis",
  isActive: true,
  role: { id: "r1", code: "ASESOR", name: "Asesor", permissions: ["colegios.ver"] },
};

describe("rbac", () => {
  it("hasPermission true cuando el permiso está presente", () => {
    expect(hasPermission(user, "colegios.ver")).toBe(true);
  });

  it("hasPermission false cuando el permiso falta", () => {
    expect(hasPermission(user, "colegios.crear")).toBe(false);
  });

  it("hasRole true cuando coincide el código", () => {
    expect(hasRole(user, "ASESOR")).toBe(true);
  });

  it("hasRole false con código distinto", () => {
    expect(hasRole(user, "JEFE_SISTEMAS")).toBe(false);
  });
});
