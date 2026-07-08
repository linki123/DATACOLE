import { prisma } from "@/lib/prisma";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import type { EstadoMeta, MetaPeriodicidad, MetaTipoMedicion } from "@/modules/metas/types";

export type SnapshotWriteData = {
  metaId: string | null;
  metaCode: string;
  nombre: string;
  periodicidad: MetaPeriodicidad;
  tipoMedicion: MetaTipoMedicion;
  unidad: string | null;
  valorMinimo: number | null;
  valorObjetivo: number | null;
  valorMaximo: number | null;
  resultado: number;
  diferencia: number | null;
  porcentaje: number | null;
  estado: EstadoMeta;
  periodoInicio: Date;
  periodoFin: Date;
  alcanceKey: string;
  asesorProfileId: string | null;
  userId: string | null;
};

/**
 * Inserta el snapshot de un periodo de forma IDEMPOTENTE: la clave única
 * (metaCode, alcanceKey, periodoInicio, periodoFin) impide duplicados; ante dos
 * cierres concurrentes, uno inserta y el otro recupera el existente (P2002).
 * Devuelve `{ creado }` para distinguir inserción de no-op.
 */
export async function crearSnapshotIdempotente(db: PrismaClient, data: SnapshotWriteData): Promise<{ id: string; creado: boolean }> {
  try {
    const created = await db.metaPeriodoSnapshot.create({ data, select: { id: true } });
    return { id: created.id, creado: true };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const existente = await db.metaPeriodoSnapshot.findFirstOrThrow({
        where: {
          metaCode: data.metaCode,
          alcanceKey: data.alcanceKey,
          periodoInicio: data.periodoInicio,
          periodoFin: data.periodoFin,
        },
        select: { id: true },
      });
      return { id: existente.id, creado: false };
    }
    throw error;
  }
}

export async function listSnapshots(
  filtro: { periodoInicio?: Date; periodoFin?: Date; asesorProfileId?: string | null; metaCode?: string },
  db: PrismaClient = prisma,
) {
  return db.metaPeriodoSnapshot.findMany({
    where: {
      ...(filtro.periodoInicio ? { periodoInicio: filtro.periodoInicio } : {}),
      ...(filtro.periodoFin ? { periodoFin: filtro.periodoFin } : {}),
      ...(filtro.asesorProfileId !== undefined ? { asesorProfileId: filtro.asesorProfileId } : {}),
      ...(filtro.metaCode ? { metaCode: filtro.metaCode } : {}),
    },
    orderBy: [{ periodoInicio: "desc" }, { metaCode: "asc" }],
  });
}
