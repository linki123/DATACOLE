import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";

export type RoleOption = {
  id: string;
  code: string | null;
  name: string;
  isSystem: boolean;
};

export type RoleRef = { id: string; code: string | null; name: string };

/** Catálogo de roles activos (para selección/asignación). */
export async function listRoles(db: DbClient = prisma): Promise<RoleOption[]> {
  return db.role.findMany({
    where: { deletedAt: null },
    select: { id: true, code: true, name: true, isSystem: true },
    orderBy: { name: "asc" },
  });
}

export async function findRoleByCode(code: string, db: DbClient = prisma): Promise<RoleRef | null> {
  return db.role.findFirst({
    where: { code, deletedAt: null },
    select: { id: true, code: true, name: true },
  });
}

export async function roleHasPermission(
  roleId: string,
  permissionCode: string,
  db: DbClient = prisma,
): Promise<boolean> {
  const count = await db.rolePermission.count({
    where: { roleId, permission: { code: permissionCode, deletedAt: null } },
  });
  return count > 0;
}

// --- Administración de la matriz Rol↔Permiso (Fase post-cierre) ---

export type RoleConPermisos = {
  id: string;
  code: string | null;
  name: string;
  description: string | null;
  isSystem: boolean;
  permisos: string[]; // códigos de permiso
};

export type PermisoCatalogo = { code: string; description: string | null };

/** Roles (no eliminados) con la lista de códigos de permiso que tienen asignados. */
export async function listRolesConPermisos(db: DbClient = prisma): Promise<RoleConPermisos[]> {
  const roles = await db.role.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      code: true,
      name: true,
      description: true,
      isSystem: true,
      permissions: { where: { permission: { deletedAt: null } }, select: { permission: { select: { code: true } } } },
    },
    orderBy: { name: "asc" },
  });
  return roles.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description,
    isSystem: r.isSystem,
    permisos: r.permissions.map((p) => p.permission.code),
  }));
}

/** Catálogo completo de permisos disponibles (no eliminados). */
export async function listAllPermissions(db: DbClient = prisma): Promise<PermisoCatalogo[]> {
  return db.permission.findMany({
    where: { deletedAt: null },
    select: { code: true, description: true },
    orderBy: { code: "asc" },
  });
}

export async function getRoleConPermisos(roleId: string, db: DbClient = prisma): Promise<RoleConPermisos | null> {
  const r = await db.role.findFirst({
    where: { id: roleId, deletedAt: null },
    select: {
      id: true,
      code: true,
      name: true,
      description: true,
      isSystem: true,
      permissions: { where: { permission: { deletedAt: null } }, select: { permission: { select: { code: true } } } },
    },
  });
  if (!r) return null;
  return { id: r.id, code: r.code, name: r.name, description: r.description, isSystem: r.isSystem, permisos: r.permissions.map((p) => p.permission.code) };
}

/** Devuelve los ids de los permisos pedidos por código (solo los que existen y no están eliminados). */
export async function findPermissionIdsByCodes(codes: string[], db: DbClient = prisma): Promise<Map<string, string>> {
  if (codes.length === 0) return new Map();
  const rows = await db.permission.findMany({ where: { code: { in: codes }, deletedAt: null }, select: { id: true, code: true } });
  return new Map(rows.map((p) => [p.code, p.id]));
}

/** Reemplaza el conjunto de permisos de un rol DENTRO de una transacción. */
export async function replaceRolePermissions(tx: DbClient, roleId: string, permissionIds: string[]): Promise<void> {
  await tx.rolePermission.deleteMany({ where: { roleId } });
  if (permissionIds.length > 0) {
    await tx.rolePermission.createMany({ data: permissionIds.map((permissionId) => ({ roleId, permissionId })) });
  }
}

/** Cuenta usuarios ACTIVOS cuyo rol (excluyendo `excludeRoleId`) tiene el permiso indicado. */
export async function countActiveUsersConPermiso(
  permissionCode: string,
  excludeRoleId: string | undefined,
  db: DbClient = prisma,
): Promise<number> {
  return db.user.count({
    where: {
      isActive: true,
      deletedAt: null,
      ...(excludeRoleId ? { roleId: { not: excludeRoleId } } : {}),
      role: { deletedAt: null, permissions: { some: { permission: { code: permissionCode, deletedAt: null } } } },
    },
  });
}
