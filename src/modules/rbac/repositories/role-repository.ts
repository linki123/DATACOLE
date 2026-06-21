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
