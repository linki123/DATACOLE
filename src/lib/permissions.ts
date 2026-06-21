import { ForbiddenError, NotAuthenticatedError } from "@/lib/errors";
import { hasPermission, hasRole, type CurrentUser } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";

/**
 * Helpers de autorización en servidor (ARCHITECTURE.md §10). Toda Server Action,
 * Route Handler o Service debe invocarlos antes de operar. Siempre resuelven el
 * usuario, rol y permisos **actuales desde la BD** (vía `getSessionUser`); no
 * confían en el `roleId` informativo del JWT.
 */

export async function requireUser(): Promise<CurrentUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new NotAuthenticatedError();
  }
  return user;
}

export async function requirePermission(permissionCode: string): Promise<CurrentUser> {
  const user = await requireUser();
  if (!hasPermission(user, permissionCode)) {
    throw new ForbiddenError();
  }
  return user;
}

export async function requireRole(roleCode: string): Promise<CurrentUser> {
  const user = await requireUser();
  if (!hasRole(user, roleCode)) {
    throw new ForbiddenError();
  }
  return user;
}
