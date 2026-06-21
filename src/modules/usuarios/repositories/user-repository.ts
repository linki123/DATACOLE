import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";
import type { CurrentUser } from "@/lib/rbac";
import { SUPER_ADMIN_PERMISSION } from "@/modules/rbac/constants";
import type { PaginationParams } from "@/lib/pagination";
import type { SortDir } from "@/lib/sort";
import type { UserDetail, UserListFilters, UserListItem } from "@/modules/usuarios/types";

export const USER_SORT_FIELDS = ["username", "name", "isActive"] as const;
export type UserSortField = (typeof USER_SORT_FIELDS)[number];
export type UserSort = { field: UserSortField; dir: SortDir };

function userOrderBy(sort?: UserSort) {
  switch (sort?.field) {
    case "name":
      return { name: sort.dir };
    case "isActive":
      return { isActive: sort.dir };
    case "username":
      return { username: sort.dir };
    default:
      return { username: "asc" as const };
  }
}

/** Registro mínimo para autenticación por nombre de usuario. */
export type AuthUserRecord = {
  id: string;
  username: string;
  name: string;
  passwordHash: string;
  isActive: boolean;
  deletedAt: Date | null;
  roleId: string;
};

export type CreateUserData = {
  username: string;
  name: string;
  email?: string;
  passwordHash: string;
  roleId: string;
};

// --- Autenticación / sesión ---

export async function findByUsernameForAuth(
  username: string,
  db: DbClient = prisma,
): Promise<AuthUserRecord | null> {
  return db.user.findFirst({
    where: { username, deletedAt: null },
    select: {
      id: true,
      username: true,
      name: true,
      passwordHash: true,
      isActive: true,
      deletedAt: true,
      roleId: true,
    },
  });
}

export async function findByIdWithPermissions(
  id: string,
  db: DbClient = prisma,
): Promise<CurrentUser | null> {
  const user = await db.user.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      username: true,
      name: true,
      isActive: true,
      role: {
        select: {
          id: true,
          code: true,
          name: true,
          permissions: {
            where: { permission: { deletedAt: null } },
            select: { permission: { select: { code: true } } },
          },
        },
      },
    },
  });

  if (!user) {
    return null;
  }

  return {
    id: user.id,
    username: user.username,
    name: user.name,
    isActive: user.isActive,
    role: {
      id: user.role.id,
      code: user.role.code,
      name: user.role.name,
      permissions: user.role.permissions.map((rp) => rp.permission.code),
    },
  };
}

// --- Lecturas de gestión ---

export async function findUserDetail(id: string, db: DbClient = prisma): Promise<UserDetail | null> {
  const user = await db.user.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      username: true,
      name: true,
      email: true,
      isActive: true,
      deletedAt: true,
      role: {
        select: {
          id: true,
          code: true,
          name: true,
          permissions: {
            where: { permission: { deletedAt: null } },
            select: { permission: { select: { code: true } } },
          },
        },
      },
      asesorProfile: { select: { id: true, deletedAt: true } },
    },
  });

  if (!user) {
    return null;
  }

  return {
    id: user.id,
    username: user.username,
    name: user.name,
    email: user.email,
    isActive: user.isActive,
    deletedAt: user.deletedAt,
    role: {
      id: user.role.id,
      code: user.role.code,
      name: user.role.name,
      permissions: user.role.permissions.map((rp) => rp.permission.code),
    },
    asesorProfile: user.asesorProfile,
  };
}

/** Búsqueda de username SIN filtrar eliminados (reserva del nombre de usuario). */
export async function findByUsernameAny(
  username: string,
  db: DbClient = prisma,
): Promise<{ id: string } | null> {
  return db.user.findUnique({ where: { username }, select: { id: true } });
}

export async function findByEmailAny(
  email: string,
  db: DbClient = prisma,
): Promise<{ id: string } | null> {
  return db.user.findUnique({ where: { email }, select: { id: true } });
}

export async function findPasswordHashById(
  id: string,
  db: DbClient = prisma,
): Promise<{ passwordHash: string } | null> {
  return db.user.findFirst({
    where: { id, deletedAt: null },
    select: { passwordHash: true },
  });
}

export async function listUsers(
  filters: UserListFilters,
  pagination: PaginationParams,
  db: DbClient = prisma,
  sort?: UserSort,
): Promise<{ items: UserListItem[]; total: number }> {
  const where = {
    deletedAt: null,
    ...(filters.roleId ? { roleId: filters.roleId } : {}),
    ...(typeof filters.isActive === "boolean" ? { isActive: filters.isActive } : {}),
    ...(filters.search
      ? {
          OR: [
            { username: { contains: filters.search, mode: "insensitive" as const } },
            { name: { contains: filters.search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    db.user.findMany({
      where,
      select: {
        id: true,
        username: true,
        name: true,
        email: true,
        isActive: true,
        role: { select: { code: true, name: true } },
      },
      orderBy: userOrderBy(sort),
      skip: (pagination.page - 1) * pagination.pageSize,
      take: pagination.pageSize,
    }),
    db.user.count({ where }),
  ]);

  return { items, total };
}

export async function countActiveSuperAdmins(
  excludeUserId: string | undefined,
  db: DbClient = prisma,
): Promise<number> {
  return db.user.count({
    where: {
      isActive: true,
      deletedAt: null,
      ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      role: { permissions: { some: { permission: { code: SUPER_ADMIN_PERMISSION } } } },
    },
  });
}

// --- Escrituras (reciben el cliente transaccional) ---

export async function createUser(db: DbClient, data: CreateUserData): Promise<{ id: string }> {
  return db.user.create({
    data: {
      username: data.username,
      name: data.name,
      email: data.email ?? null,
      passwordHash: data.passwordHash,
      roleId: data.roleId,
      isActive: true,
    },
    select: { id: true },
  });
}

export async function updateUserData(
  db: DbClient,
  id: string,
  data: { name: string; email: string | null },
): Promise<void> {
  await db.user.update({ where: { id }, data: { name: data.name, email: data.email } });
}

export async function setActive(db: DbClient, id: string, isActive: boolean): Promise<void> {
  await db.user.update({ where: { id }, data: { isActive } });
}

export async function softDeleteUser(db: DbClient, id: string): Promise<void> {
  await db.user.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
}

export async function setRole(db: DbClient, id: string, roleId: string): Promise<void> {
  await db.user.update({ where: { id }, data: { roleId } });
}

export async function setPasswordHash(db: DbClient, id: string, passwordHash: string): Promise<void> {
  await db.user.update({ where: { id }, data: { passwordHash } });
}
