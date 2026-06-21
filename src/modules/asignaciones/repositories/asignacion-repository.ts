import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";
import type { ColegioAsignado } from "@/modules/asignaciones/types";

export type AsignacionRef = {
  id: string;
  activo: boolean;
  deletedAt: Date | null;
  colegioId: string;
  asesorProfileId: string;
};

export async function createAsignacion(
  db: DbClient,
  data: { asesorProfileId: string; colegioId: string },
): Promise<{ id: string }> {
  return db.asignacionColegio.create({
    data: { asesorProfileId: data.asesorProfileId, colegioId: data.colegioId, activo: true },
    select: { id: true },
  });
}

/** Desasigna conservando la fila (historial): activo=false, unassignedAt=now. */
export async function deactivate(db: DbClient, id: string): Promise<void> {
  await db.asignacionColegio.update({
    where: { id },
    data: { activo: false, unassignedAt: new Date() },
  });
}

export async function findById(db: DbClient, id: string): Promise<AsignacionRef | null> {
  return db.asignacionColegio.findUnique({
    where: { id },
    select: { id: true, activo: true, deletedAt: true, colegioId: true, asesorProfileId: true },
  });
}

/** Asignación activa de un colegio (a lo sumo una, garantizada por índice parcial). */
export async function findActivaPorColegio(
  colegioId: string,
  db: DbClient = prisma,
): Promise<{ id: string } | null> {
  return db.asignacionColegio.findFirst({
    where: { colegioId, activo: true, deletedAt: null },
    select: { id: true },
  });
}

/** Colegios asignados activamente a un asesor. */
export async function listActivasPorAsesor(
  asesorProfileId: string,
  db: DbClient = prisma,
): Promise<ColegioAsignado[]> {
  const rows = await db.asignacionColegio.findMany({
    where: { asesorProfileId, activo: true, deletedAt: null },
    select: {
      id: true,
      colegio: {
        select: { id: true, nombre: true, ciudad: true, estado: { select: { nombre: true } } },
      },
    },
    orderBy: { colegio: { nombre: "asc" } },
  });
  return rows.map((r) => ({
    asignacionId: r.id,
    colegioId: r.colegio.id,
    nombre: r.colegio.nombre,
    ciudad: r.colegio.ciudad,
    estado: r.colegio.estado?.nombre ?? null,
  }));
}

/** Conteo de asignaciones activas agrupado por asesor (para la vista de carga). */
export async function countActivasAgrupadas(
  db: DbClient = prisma,
): Promise<Map<string, number>> {
  const grouped = await db.asignacionColegio.groupBy({
    by: ["asesorProfileId"],
    where: { activo: true, deletedAt: null },
    _count: { _all: true },
  });
  return new Map(grouped.map((g) => [g.asesorProfileId, g._count._all]));
}
