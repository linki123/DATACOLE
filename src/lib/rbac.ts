/**
 * Tipos y verificaciones puras de RBAC (sin acceso a datos ni a Auth.js), para
 * poder probarlas de forma aislada. La obtención del usuario actual vive en
 * `src/lib/session.ts` y la imposición de reglas en `src/lib/permissions.ts`.
 */

export type CurrentUser = {
  id: string;
  username: string;
  name: string;
  isActive: boolean;
  role: {
    id: string;
    code: string | null;
    name: string;
    /** Códigos de permiso efectivos del rol. */
    permissions: string[];
  };
};

export function hasPermission(user: CurrentUser, permissionCode: string): boolean {
  return user.role.permissions.includes(permissionCode);
}

export function hasRole(user: CurrentUser, roleCode: string): boolean {
  return user.role.code === roleCode;
}
