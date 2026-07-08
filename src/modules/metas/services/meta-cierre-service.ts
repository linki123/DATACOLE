import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { listMetas } from "@/modules/metas/repositories/meta-repository";
import { crearSnapshotIdempotente } from "@/modules/metas/repositories/snapshot-repository";
import { computeFilasCore } from "@/modules/metas/services/meta-report-service";
import type { MetaPeriodicidad } from "@/modules/metas/types";

export type CierreResultado = { snapshotsCreados: number; snapshotsExistentes: number; asesores: number };

/**
 * Consolida (cierra) un periodo en snapshots inmutables, por asesor. IDEMPOTENTE:
 * la clave única del snapshot evita duplicados ante dos ejecuciones simultáneas.
 * Solo consolida filas con resultado (omite SIN_DATOS/NO_APLICA). No realiza
 * autorización (núcleo parametrizado por cliente para pruebas).
 */
export async function cerrarPeriodoCore(
  db: PrismaClient,
  input: { periodicidad: MetaPeriodicidad; fecha: Date; ahora: Date },
): Promise<CierreResultado> {
  const metas = await listMetas(db, { soloActivas: true, periodicidad: input.periodicidad });
  const asesores = await db.asesorProfile.findMany({
    where: { deletedAt: null, user: { isActive: true, deletedAt: null } },
    select: { id: true, userId: true },
  });

  let creados = 0;
  let existentes = 0;
  for (const asesor of asesores) {
    const filas = await computeFilasCore({ db, periodicidad: input.periodicidad, fecha: input.fecha, userId: asesor.userId, ahora: input.ahora }, metas);
    for (const f of filas) {
      if (f.resultado === null || f.estado === "SIN_DATOS" || f.estado === "NO_APLICA") continue;
      const r = await crearSnapshotIdempotente(db, {
        metaId: null,
        metaCode: f.code,
        nombre: f.nombre,
        periodicidad: f.periodicidad,
        tipoMedicion: f.tipoMedicion,
        unidad: f.unidad,
        valorMinimo: f.valorMinimo,
        valorObjetivo: f.valorObjetivo,
        valorMaximo: f.valorMaximo,
        resultado: f.resultado,
        diferencia: f.diferencia,
        porcentaje: f.porcentaje,
        estado: f.estado,
        periodoInicio: f.periodoInicio,
        periodoFin: f.periodoFin,
        alcanceKey: `ASESOR:${asesor.id}`,
        asesorProfileId: asesor.id,
        userId: asesor.userId,
      });
      if (r.creado) creados++;
      else existentes++;
    }
  }
  return { snapshotsCreados: creados, snapshotsExistentes: existentes, asesores: asesores.length };
}

/** Cierre manual idempotente (jefatura con `metas.cerrar_periodo`). */
export async function cerrarPeriodo(periodicidad: MetaPeriodicidad, fecha: Date): Promise<CierreResultado> {
  const actor = await requirePermission("metas.cerrar_periodo");
  const r = await cerrarPeriodoCore(prisma, { periodicidad, fecha, ahora: new Date() });
  await recordAudit(prisma, {
    actorUserId: actor.id,
    action: "INSERT",
    entity: "MetaPeriodoSnapshot",
    entityId: null,
    after: { cierre: true, periodicidad, snapshotsCreados: r.snapshotsCreados, snapshotsExistentes: r.snapshotsExistentes },
  });
  return r;
}
