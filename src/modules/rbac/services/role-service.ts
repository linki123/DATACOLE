import { requirePermission } from "@/lib/permissions";
import { listRoles, type RoleOption } from "@/modules/rbac/repositories/role-repository";

/** Catálogo de roles para la UI (requiere permiso `roles.ver`). */
export async function getRoleOptions(): Promise<RoleOption[]> {
  await requirePermission("roles.ver");
  return listRoles();
}
