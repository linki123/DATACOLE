import bcrypt from "bcrypt";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireUser } from "@/lib/permissions";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import {
  buildPaginatedResult,
  normalizePagination,
  type PaginatedResult,
  type PaginationInput,
} from "@/lib/pagination";
import { ROLE_ASESOR, SUPER_ADMIN_PERMISSION } from "@/modules/rbac/constants";
import { findRoleByCode, roleHasPermission } from "@/modules/rbac/repositories/role-repository";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import * as userRepo from "@/modules/usuarios/repositories/user-repository";
import * as asesorRepo from "@/modules/asesores/repositories/asesor-repository";
import type {
  ChangePasswordInput,
  CreateUserInput,
  ResetPasswordInput,
  UpdateUserInput,
} from "@/modules/usuarios/schemas/user-schema";
import type { UserDetail, UserListFilters, UserListItem } from "@/modules/usuarios/types";

const BCRYPT_ROUNDS = 12;

/** Impide dejar el sistema sin ningún super administrador activo. */
async function ensureNotLastSuperAdmin(target: UserDetail, excludeUserId: string): Promise<void> {
  const targetIsSuperAdmin = target.role.permissions.includes(SUPER_ADMIN_PERMISSION);
  if (!targetIsSuperAdmin || !target.isActive) {
    return;
  }
  const others = await userRepo.countActiveSuperAdmins(excludeUserId);
  if (others === 0) {
    throw new ConflictError("Debe quedar al menos un super administrador activo.");
  }
}

export async function listUsers(input: {
  filters: UserListFilters;
  pagination: PaginationInput;
  sort?: import("@/modules/usuarios/repositories/user-repository").UserSort;
}): Promise<PaginatedResult<UserListItem>> {
  await requirePermission("usuarios.ver");
  const pagination = normalizePagination(input.pagination);
  const { items, total } = await userRepo.listUsers(input.filters, pagination, undefined, input.sort);
  return buildPaginatedResult(items, total, pagination);
}

export async function getUserDetail(id: string): Promise<UserDetail> {
  await requirePermission("usuarios.ver");
  const user = await userRepo.findUserDetail(id);
  if (!user) {
    throw new NotFoundError("El usuario no existe.");
  }
  return user;
}

export async function createUser(input: CreateUserInput): Promise<{ id: string }> {
  const actor = await requirePermission("usuarios.crear");

  const role = await findRoleByCode(input.roleCode);
  if (!role) {
    throw new ValidationError("El rol indicado no existe.");
  }
  if (await userRepo.findByUsernameAny(input.username)) {
    throw new ConflictError("El nombre de usuario ya está en uso.");
  }
  if (input.email && (await userRepo.findByEmailAny(input.email))) {
    throw new ConflictError("El correo ya está en uso.");
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  return prisma.$transaction(async (tx) => {
    const user = await userRepo.createUser(tx, {
      username: input.username,
      name: input.name,
      email: input.email,
      passwordHash,
      roleId: role.id,
    });
    if (role.code === ROLE_ASESOR) {
      await asesorRepo.createProfile(tx, user.id);
    }
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "INSERT",
      entity: "User",
      entityId: user.id,
      after: { username: input.username, name: input.name, email: input.email ?? null, roleCode: role.code },
    });
    return user;
  });
}

export async function updateUser(id: string, input: UpdateUserInput): Promise<void> {
  const actor = await requirePermission("usuarios.editar");
  const before = await userRepo.findUserDetail(id);
  if (!before) {
    throw new NotFoundError("El usuario no existe.");
  }
  const email = input.email ?? null;
  if (email && email !== before.email) {
    const used = await userRepo.findByEmailAny(email);
    if (used && used.id !== id) {
      throw new ConflictError("El correo ya está en uso.");
    }
  }

  await prisma.$transaction(async (tx) => {
    await userRepo.updateUserData(tx, id, { name: input.name, email });
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "UPDATE",
      entity: "User",
      entityId: id,
      before: { name: before.name, email: before.email },
      after: { name: input.name, email },
    });
  });
}

export async function setUserActive(id: string, isActive: boolean): Promise<void> {
  const actor = await requirePermission("usuarios.desactivar");
  const target = await userRepo.findUserDetail(id);
  if (!target) {
    throw new NotFoundError("El usuario no existe.");
  }
  if (!isActive) {
    if (id === actor.id) {
      throw new ConflictError("No puedes desactivar tu propia cuenta.");
    }
    await ensureNotLastSuperAdmin(target, id);
  }
  if (target.isActive === isActive) {
    return;
  }

  await prisma.$transaction(async (tx) => {
    await userRepo.setActive(tx, id, isActive);
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "UPDATE",
      entity: "User",
      entityId: id,
      before: { isActive: target.isActive },
      after: { isActive },
    });
  });
}

export async function softDeleteUser(id: string): Promise<void> {
  const actor = await requirePermission("usuarios.desactivar");
  const target = await userRepo.findUserDetail(id);
  if (!target) {
    throw new NotFoundError("El usuario no existe.");
  }
  if (id === actor.id) {
    throw new ConflictError("No puedes eliminar tu propia cuenta.");
  }
  await ensureNotLastSuperAdmin(target, id);

  await prisma.$transaction(async (tx) => {
    await userRepo.softDeleteUser(tx, id);
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "SOFT_DELETE",
      entity: "User",
      entityId: id,
      before: { username: target.username, isActive: target.isActive },
    });
  });
}

export async function resetPassword(id: string, input: ResetPasswordInput): Promise<void> {
  const actor = await requirePermission("usuarios.editar");
  if (id === actor.id) {
    throw new ForbiddenError("Usa «cambiar mi contraseña» para tu propia cuenta.");
  }
  const target = await userRepo.findUserDetail(id);
  if (!target) {
    throw new NotFoundError("El usuario no existe.");
  }
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  await prisma.$transaction(async (tx) => {
    await userRepo.setPasswordHash(tx, id, passwordHash);
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "UPDATE",
      entity: "User",
      entityId: id,
      after: { passwordUpdated: true },
    });
  });
}

export async function changeOwnPassword(input: ChangePasswordInput): Promise<void> {
  const actor = await requireUser();
  const record = await userRepo.findPasswordHashById(actor.id);
  if (!record) {
    throw new NotFoundError("Usuario no encontrado.");
  }
  const valid = await bcrypt.compare(input.currentPassword, record.passwordHash);
  if (!valid) {
    throw new ValidationError("La contraseña actual no es correcta.");
  }
  const passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);

  await prisma.$transaction(async (tx) => {
    await userRepo.setPasswordHash(tx, actor.id, passwordHash);
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "UPDATE",
      entity: "User",
      entityId: actor.id,
      after: { passwordUpdated: true },
    });
  });
}

export async function assignRole(id: string, roleCode: string): Promise<void> {
  const actor = await requirePermission("usuarios.editar");
  const target = await userRepo.findUserDetail(id);
  if (!target) {
    throw new NotFoundError("El usuario no existe.");
  }
  const newRole = await findRoleByCode(roleCode);
  if (!newRole) {
    throw new ValidationError("El rol indicado no existe.");
  }
  if (newRole.id === target.role.id) {
    return;
  }

  const wasAsesor = target.role.code === ROLE_ASESOR;
  const willBeAsesor = newRole.code === ROLE_ASESOR;
  const targetIsSuperAdmin = target.role.permissions.includes(SUPER_ADMIN_PERMISSION);
  const newIsSuperAdmin = await roleHasPermission(newRole.id, SUPER_ADMIN_PERMISSION);

  if (target.isActive && targetIsSuperAdmin && !newIsSuperAdmin) {
    const others = await userRepo.countActiveSuperAdmins(id);
    if (others === 0) {
      throw new ConflictError("Debe quedar al menos un super administrador activo.");
    }
  }

  if (wasAsesor && !willBeAsesor && target.asesorProfile) {
    const active = await asesorRepo.countActiveAssignments(target.asesorProfile.id);
    if (active > 0) {
      throw new ConflictError(
        "El asesor tiene asignaciones activas; resuélvelas antes de cambiar el rol.",
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    await userRepo.setRole(tx, id, newRole.id);

    if (willBeAsesor) {
      const profile = await asesorRepo.findByUserId(target.id, tx);
      if (!profile) {
        await asesorRepo.createProfile(tx, target.id);
      } else if (profile.deletedAt !== null) {
        await asesorRepo.reactivateProfile(tx, profile.id);
      }
    } else if (wasAsesor && target.asesorProfile && target.asesorProfile.deletedAt === null) {
      await asesorRepo.softDeleteProfile(tx, target.asesorProfile.id);
    }

    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "UPDATE",
      entity: "User",
      entityId: id,
      before: { roleCode: target.role.code },
      after: { roleCode: newRole.code },
    });
  });
}
