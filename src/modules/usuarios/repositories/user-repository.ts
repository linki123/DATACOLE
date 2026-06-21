import { prisma } from "@/lib/prisma";
import type { CurrentUser } from "@/lib/rbac";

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

/** Busca un usuario no eliminado por username (para `authorize`). */
export async function findByUsernameForAuth(username: string): Promise<AuthUserRecord | null> {
  return prisma.user.findFirst({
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

/** Carga el usuario actual con su rol y permisos efectivos (excluye eliminados). */
export async function findByIdWithPermissions(id: string): Promise<CurrentUser | null> {
  const user = await prisma.user.findFirst({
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
