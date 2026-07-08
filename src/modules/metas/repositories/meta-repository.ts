import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";
import type { Meta } from "@/generated/prisma/client";
import type { MetaConfig, MetaPeriodicidad } from "@/modules/metas/types";

function toConfig(m: Meta): MetaConfig {
  return {
    id: m.id,
    code: m.code,
    nombre: m.nombre,
    descripcion: m.descripcion,
    periodicidad: m.periodicidad,
    tipoMedicion: m.tipoMedicion,
    unidad: m.unidad,
    valorMinimo: m.valorMinimo === null ? null : Number(m.valorMinimo),
    valorObjetivo: m.valorObjetivo === null ? null : Number(m.valorObjetivo),
    valorMaximo: m.valorMaximo === null ? null : Number(m.valorMaximo),
    alcance: m.alcance,
    rolCode: m.rolCode,
    metricaCode: m.metricaCode,
    orden: m.orden,
    activa: m.activa,
  };
}

export type MetaWriteData = Omit<MetaConfig, "id">;

export async function listMetas(db: DbClient = prisma, opts?: { soloActivas?: boolean; periodicidad?: MetaPeriodicidad }): Promise<MetaConfig[]> {
  const rows = await db.meta.findMany({
    where: {
      deletedAt: null,
      ...(opts?.soloActivas ? { activa: true } : {}),
      ...(opts?.periodicidad ? { periodicidad: opts.periodicidad } : {}),
    },
    orderBy: [{ periodicidad: "asc" }, { orden: "asc" }, { nombre: "asc" }],
  });
  return rows.map(toConfig);
}

export async function getMetaById(id: string, db: DbClient = prisma): Promise<MetaConfig | null> {
  const m = await db.meta.findFirst({ where: { id, deletedAt: null } });
  return m ? toConfig(m) : null;
}

export async function findByCode(code: string, db: DbClient = prisma): Promise<{ id: string } | null> {
  return db.meta.findFirst({ where: { code, deletedAt: null }, select: { id: true } });
}

export async function createMeta(db: DbClient, data: MetaWriteData): Promise<{ id: string }> {
  return db.meta.create({ data, select: { id: true } });
}

/** Actualiza solo campos editables desde la interfaz (el `code` y la métrica no se reescriben aquí). */
export async function updateMeta(db: DbClient, id: string, data: Partial<MetaWriteData>): Promise<void> {
  await db.meta.update({ where: { id }, data });
}

export async function softDeleteMeta(db: DbClient, id: string): Promise<void> {
  await db.meta.update({ where: { id }, data: { deletedAt: new Date(), activa: false } });
}
