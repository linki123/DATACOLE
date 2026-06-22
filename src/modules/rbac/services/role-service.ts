import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { SUPER_ADMIN_PERMISSION } from "@/modules/rbac/constants";
import {
  countActiveUsersConPermiso,
  findPermissionIdsByCodes,
  getRoleConPermisos,
  listAllPermissions,
  listRoles,
  listRolesConPermisos,
  replaceRolePermissions,
  type PermisoCatalogo,
  type RoleConPermisos,
  type RoleOption,
} from "@/modules/rbac/repositories/role-repository";

const TX_OPTS = { timeout: 10_000, maxWait: 5_000 } as const;

/**
 * Permisos que NUNCA deben quedarse sin al menos un usuario activo que los posea:
 * el super administrador (`configuracion.gestionar`) y la administración de permisos
 * (`permisos.gestionar`). Impide el auto-bloqueo y dejar el sistema sin gestión.
 */
const PERMISOS_CRITICOS = [SUPER_ADMIN_PERMISSION, "permisos.gestionar"] as const;

/** Catálogo de roles para la UI (requiere permiso `roles.ver`). */
export async function getRoleOptions(): Promise<RoleOption[]> {
  await requirePermission("roles.ver");
  return listRoles();
}

export type PermisoConModulo = PermisoCatalogo & { modulo: string };

export type RolesAdminData = {
  roles: RoleConPermisos[];
  permisos: PermisoConModulo[];
};

/** Datos para la pantalla de administración de roles/permisos (requiere `permisos.gestionar`). */
export async function getRolesAdmin(db: PrismaClient = prisma): Promise<RolesAdminData> {
  await requirePermission("permisos.gestionar");
  const [roles, permisos] = await Promise.all([listRolesConPermisos(db), listAllPermissions(db)]);
  return {
    roles,
    permisos: permisos.map((p) => ({ ...p, modulo: p.code.split(".")[0] })),
  };
}

/**
 * Reemplaza el conjunto de permisos de un rol. Solo modifica la relación
 * `RolePermission`; los códigos estables de roles y permisos no cambian. Valida:
 * códigos existentes, y que no se deje al sistema sin super administrador ni sin
 * gestión de permisos (anti-bloqueo). Auditoría transaccional before/after.
 */
export async function actualizarPermisosRol(roleId: string, codigosSolicitados: string[], db: PrismaClient = prisma): Promise<void> {
  const actor = await requirePermission("permisos.gestionar");

  const role = await getRoleConPermisos(roleId, db);
  if (!role) throw new NotFoundError("El rol no existe.");

  // Normaliza y deduplica los códigos solicitados.
  const codigos = [...new Set(codigosSolicitados.map((c) => c.trim()).filter(Boolean))];

  // Solo se aceptan códigos de permiso EXISTENTES (no se inventan códigos arbitrarios).
  const idsPorCodigo = await findPermissionIdsByCodes(codigos, db);
  const desconocidos = codigos.filter((c) => !idsPorCodigo.has(c));
  if (desconocidos.length > 0) {
    throw new ValidationError(`Permisos inexistentes: ${desconocidos.join(", ")}.`);
  }

  // Anti-bloqueo: por cada permiso crítico que se RETIRA del rol, debe existir otro
  // usuario activo (en otro rol) que lo conserve.
  const previos = new Set(role.permisos);
  const nuevos = new Set(codigos);
  for (const critico of PERMISOS_CRITICOS) {
    const seRetira = previos.has(critico) && !nuevos.has(critico);
    if (!seRetira) continue;
    const otros = await countActiveUsersConPermiso(critico, roleId, db);
    if (otros === 0) {
      throw new ConflictError(
        critico === SUPER_ADMIN_PERMISSION
          ? "No se puede retirar este permiso: dejaría al sistema sin un super administrador activo."
          : "No se puede retirar este permiso: dejaría al sistema sin nadie que pueda administrar permisos.",
      );
    }
  }

  const permissionIds = codigos.map((c) => idsPorCodigo.get(c)!);
  await db.$transaction(async (tx) => {
    await replaceRolePermissions(tx, roleId, permissionIds);
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "UPDATE",
      entity: "RolePermission",
      entityId: roleId,
      before: { rol: role.code ?? role.name, permisos: role.permisos.sort() },
      after: { rol: role.code ?? role.name, permisos: [...codigos].sort() },
    });
  }, TX_OPTS);
}
