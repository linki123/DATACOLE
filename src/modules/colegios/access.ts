import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";

/**
 * Comprueba que un colegio existe y, si se pasa `restrictToAsesorProfileId`
 * (actor ASESOR), que esté asignado activamente a ese perfil. Helper compartido
 * para el aislamiento en los dominios CRM/tickets (Fases 6-7).
 */
export async function findColegioAccesible(
  colegioId: string,
  db: DbClient = prisma,
  opts?: { restrictToAsesorProfileId?: string },
): Promise<{ id: string; nombre: string } | null> {
  return db.colegio.findFirst({
    where: {
      id: colegioId,
      deletedAt: null,
      ...(opts?.restrictToAsesorProfileId
        ? { asignaciones: { some: { asesorProfileId: opts.restrictToAsesorProfileId, activo: true, deletedAt: null } } }
        : {}),
    },
    select: { id: true, nombre: true },
  });
}
