import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";
import type { CurrentUser } from "@/lib/rbac";
import { ROLE_ASESOR } from "@/modules/rbac/constants";
import { findActiveProfileByUserId } from "@/modules/asesores/repositories/asesor-repository";

/**
 * Aislamiento de asesores reutilizable (Fases 4-5). Si el actor tiene rol ASESOR
 * devuelve el id de su perfil activo para restringir las consultas a sus colegios
 * asignados; `"none"` = asesor sin perfil activo (no ve nada); `undefined` = sin
 * restricción (otros roles). Mismo criterio que en `colegio-service`.
 */
export async function resolverRestriccionAsesor(
  actor: CurrentUser,
  db: DbClient = prisma,
): Promise<string | "none" | undefined> {
  if (actor.role.code !== ROLE_ASESOR) return undefined;
  const profile = await findActiveProfileByUserId(actor.id, db);
  return profile ? profile.id : "none";
}
