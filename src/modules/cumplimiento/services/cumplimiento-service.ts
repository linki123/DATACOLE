import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import { requirePermission, requireUser } from "@/lib/permissions";
import { ValidationError } from "@/lib/errors";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { calificarCumplimiento, type EstadoCumplimiento } from "@/modules/cumplimiento/calificacion";
import * as repo from "@/modules/cumplimiento/repositories/cumplimiento-repository";

export type CumplimientoDiario = {
  programadasHoy: number;
  agendadasHoy: number;
  realizadasHoy: number;
  umbral: number;
  estado: EstadoCumplimiento;
};

/** Cálculo del cumplimiento diario de un usuario (testeable con cliente y `ahora`). */
export async function computeCumplimientoCore(client: PrismaClient, userId: string, ahora: Date): Promise<CumplimientoDiario> {
  const [conteos, umbral] = await Promise.all([repo.contarCumplimientoDia(client, userId, ahora), repo.getUmbralDiario(client)]);
  return { ...conteos, umbral, estado: calificarCumplimiento(conteos.realizadasHoy, umbral) };
}

/** Cumplimiento diario del asesor autenticado (solo su alcance). */
export async function getMiCumplimientoDiario(): Promise<CumplimientoDiario> {
  const actor = await requireUser();
  return computeCumplimientoCore(prisma, actor.id, new Date());
}

/** Configuración actual del umbral (para la pantalla de configuración). */
export async function getConfiguracionCumplimiento(): Promise<{ umbralDiario: number }> {
  await requirePermission("cumplimiento.configurar");
  return { umbralDiario: await repo.getUmbralDiario(prisma) };
}

export async function configurarUmbralDiario(umbralDiario: number): Promise<void> {
  const actor = await requirePermission("cumplimiento.configurar");
  if (!Number.isInteger(umbralDiario) || umbralDiario < 1) {
    throw new ValidationError("El umbral diario debe ser un entero igual o mayor que 1.");
  }
  await prisma.$transaction(async (tx) => {
    await repo.upsertUmbralDiario(tx, umbralDiario);
    await recordAudit(tx, { actorUserId: actor.id, action: "UPDATE", entity: "ConfiguracionCumplimiento", entityId: "DEFAULT", after: { umbralDiario } });
  });
}
