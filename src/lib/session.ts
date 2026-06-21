import { cache } from "react";
import { auth } from "@/lib/auth";
import { findByIdWithPermissions } from "@/modules/usuarios/repositories/user-repository";
import type { CurrentUser } from "@/lib/rbac";

/**
 * Devuelve el usuario actual cargado **desde la base de datos** (rol y permisos
 * vigentes), o `null` si no hay sesión válida. Revalida en cada request que el
 * usuario siga activo y no esté eliminado lógicamente: un JWT válido de un
 * usuario luego desactivado/eliminado queda bloqueado. Cacheado por request.
 */
export const getSessionUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return null;
  }
  const user = await findByIdWithPermissions(userId);
  if (!user || !user.isActive) {
    return null;
  }
  return user;
});
