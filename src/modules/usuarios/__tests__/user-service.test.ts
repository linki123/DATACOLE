import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConflictError, ForbiddenError, ValidationError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/rbac";
import { requirePermission, requireUser } from "@/lib/permissions";
import * as userRepo from "@/modules/usuarios/repositories/user-repository";
import * as asesorRepo from "@/modules/asesores/repositories/asesor-repository";
import * as roleRepo from "@/modules/rbac/repositories/role-repository";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import bcrypt from "bcrypt";
import type { UserDetail } from "@/modules/usuarios/types";
import {
  assignRole,
  changeOwnPassword,
  createUser,
  resetPassword,
  setUserActive,
  softDeleteUser,
} from "@/modules/usuarios/services/user-service";

vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: async (fn: (tx: unknown) => unknown) => fn({}) },
}));
vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn(), requireUser: vi.fn() }));
vi.mock("@/modules/usuarios/repositories/user-repository", () => ({
  findByUsernameAny: vi.fn(),
  findByEmailAny: vi.fn(),
  findUserDetail: vi.fn(),
  findPasswordHashById: vi.fn(),
  countActiveSuperAdmins: vi.fn(),
  createUser: vi.fn(),
  updateUserData: vi.fn(),
  setActive: vi.fn(),
  softDeleteUser: vi.fn(),
  setRole: vi.fn(),
  setPasswordHash: vi.fn(),
  listUsers: vi.fn(),
}));
vi.mock("@/modules/asesores/repositories/asesor-repository", () => ({
  findByUserId: vi.fn(),
  createProfile: vi.fn(),
  reactivateProfile: vi.fn(),
  softDeleteProfile: vi.fn(),
  countActiveAssignments: vi.fn(),
}));
vi.mock("@/modules/rbac/repositories/role-repository", () => ({
  findRoleByCode: vi.fn(),
  roleHasPermission: vi.fn(),
  listRoles: vi.fn(),
}));
vi.mock("@/modules/auditoria/services/audit-service", () => ({ recordAudit: vi.fn() }));
vi.mock("bcrypt", () => ({ default: { hash: vi.fn(), compare: vi.fn() } }));

const actor: CurrentUser = {
  id: "actor1",
  username: "admin",
  name: "Admin",
  isActive: true,
  role: { id: "radmin", code: "JEFE_SOPORTE", name: "Jefe de Soporte", permissions: ["configuracion.gestionar"] },
};

function detail(overrides: Partial<UserDetail> = {}): UserDetail {
  return {
    id: "u1",
    username: "pepe",
    name: "Pepe",
    email: null,
    isActive: true,
    deletedAt: null,
    role: { id: "rc", code: "COMERCIAL", name: "Comercial", permissions: ["colegios.ver"] },
    asesorProfile: null,
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requirePermission).mockResolvedValue(actor);
  vi.mocked(requireUser).mockResolvedValue(actor);
  vi.mocked(bcrypt.hash).mockResolvedValue("hashed" as never);
});

describe("createUser", () => {
  it("crea usuario, crea perfil de asesor si el rol es ASESOR y audita sin contraseña", async () => {
    vi.mocked(roleRepo.findRoleByCode).mockResolvedValue({ id: "rA", code: "ASESOR", name: "Asesor" });
    vi.mocked(userRepo.findByUsernameAny).mockResolvedValue(null);
    vi.mocked(userRepo.createUser).mockResolvedValue({ id: "u9" });

    await createUser({ username: "nuevo", name: "Nuevo", roleCode: "ASESOR", password: "passwordlarga12" });

    expect(userRepo.createUser).toHaveBeenCalled();
    expect(asesorRepo.createProfile).toHaveBeenCalledWith(expect.anything(), "u9");
    const auditArg = vi.mocked(recordAudit).mock.calls[0][1];
    expect(auditArg.action).toBe("INSERT");
    expect(JSON.stringify(auditArg.after)).not.toContain("hashed");
  });

  it("rechaza username ya existente", async () => {
    vi.mocked(roleRepo.findRoleByCode).mockResolvedValue({ id: "rc", code: "COMERCIAL", name: "Comercial" });
    vi.mocked(userRepo.findByUsernameAny).mockResolvedValue({ id: "existing" });
    await expect(
      createUser({ username: "pepe", name: "Pepe", roleCode: "COMERCIAL", password: "passwordlarga12" }),
    ).rejects.toBeInstanceOf(ConflictError);
  });
});

describe("protecciones administrativas", () => {
  it("no permite desactivarse a sí mismo", async () => {
    vi.mocked(userRepo.findUserDetail).mockResolvedValue(detail({ id: actor.id }));
    await expect(setUserActive(actor.id, false)).rejects.toBeInstanceOf(ConflictError);
  });

  it("no permite eliminarse a sí mismo", async () => {
    vi.mocked(userRepo.findUserDetail).mockResolvedValue(detail({ id: actor.id }));
    await expect(softDeleteUser(actor.id)).rejects.toBeInstanceOf(ConflictError);
  });

  it("no deja el sistema sin super administrador activo al desactivar", async () => {
    vi.mocked(userRepo.findUserDetail).mockResolvedValue(
      detail({ id: "u2", role: { id: "rs", code: "JEFE_SISTEMAS", name: "Jefe", permissions: ["configuracion.gestionar"] } }),
    );
    vi.mocked(userRepo.countActiveSuperAdmins).mockResolvedValue(0);
    await expect(setUserActive("u2", false)).rejects.toBeInstanceOf(ConflictError);
  });

  it("no permite restablecer la propia contraseña por la acción administrativa", async () => {
    await expect(resetPassword(actor.id, { password: "passwordlarga12" })).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("changeOwnPassword", () => {
  it("rechaza si la contraseña actual es incorrecta", async () => {
    vi.mocked(userRepo.findPasswordHashById).mockResolvedValue({ passwordHash: "stored" });
    vi.mocked(bcrypt.compare).mockResolvedValue(false as never);
    await expect(
      changeOwnPassword({ currentPassword: "mala", newPassword: "passwordlarga12" }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("actualiza la contraseña cuando la actual es correcta", async () => {
    vi.mocked(userRepo.findPasswordHashById).mockResolvedValue({ passwordHash: "stored" });
    vi.mocked(bcrypt.compare).mockResolvedValue(true as never);
    await changeOwnPassword({ currentPassword: "buena", newPassword: "passwordlarga12" });
    expect(userRepo.setPasswordHash).toHaveBeenCalledWith(expect.anything(), actor.id, "hashed");
  });
});

describe("assignRole — transiciones de asesor", () => {
  it("bloquea el cambio de rol de un asesor con asignaciones activas", async () => {
    vi.mocked(userRepo.findUserDetail).mockResolvedValue(
      detail({
        id: "u3",
        role: { id: "rA", code: "ASESOR", name: "Asesor", permissions: ["colegios.ver"] },
        asesorProfile: { id: "p1", deletedAt: null },
      }),
    );
    vi.mocked(roleRepo.findRoleByCode).mockResolvedValue({ id: "rc", code: "COMERCIAL", name: "Comercial" });
    vi.mocked(roleRepo.roleHasPermission).mockResolvedValue(false);
    vi.mocked(asesorRepo.countActiveAssignments).mockResolvedValue(2);
    await expect(assignRole("u3", "COMERCIAL")).rejects.toBeInstanceOf(ConflictError);
  });

  it("desactiva el perfil de asesor cuando deja de serlo sin asignaciones", async () => {
    vi.mocked(userRepo.findUserDetail).mockResolvedValue(
      detail({
        id: "u3",
        role: { id: "rA", code: "ASESOR", name: "Asesor", permissions: ["colegios.ver"] },
        asesorProfile: { id: "p1", deletedAt: null },
      }),
    );
    vi.mocked(roleRepo.findRoleByCode).mockResolvedValue({ id: "rc", code: "COMERCIAL", name: "Comercial" });
    vi.mocked(roleRepo.roleHasPermission).mockResolvedValue(false);
    vi.mocked(asesorRepo.countActiveAssignments).mockResolvedValue(0);
    await assignRole("u3", "COMERCIAL");
    expect(asesorRepo.softDeleteProfile).toHaveBeenCalledWith(expect.anything(), "p1");
    expect(asesorRepo.createProfile).not.toHaveBeenCalled();
  });

  it("reactiva el perfil existente al volver a ser asesor (sin duplicar)", async () => {
    vi.mocked(userRepo.findUserDetail).mockResolvedValue(
      detail({ id: "u3", role: { id: "rc", code: "COMERCIAL", name: "Comercial", permissions: ["colegios.ver"] } }),
    );
    vi.mocked(roleRepo.findRoleByCode).mockResolvedValue({ id: "rA", code: "ASESOR", name: "Asesor" });
    vi.mocked(roleRepo.roleHasPermission).mockResolvedValue(false);
    vi.mocked(asesorRepo.findByUserId).mockResolvedValue({ id: "p1", deletedAt: new Date() });
    await assignRole("u3", "ASESOR");
    expect(asesorRepo.reactivateProfile).toHaveBeenCalledWith(expect.anything(), "p1");
    expect(asesorRepo.createProfile).not.toHaveBeenCalled();
  });
});
