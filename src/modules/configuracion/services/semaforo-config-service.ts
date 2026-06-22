import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { getSemaforoConfig, upsertSemaforoConfig, type SemaforoConfig } from "@/modules/configuracion/repositories/semaforo-config-repository";
import { semaforoConfigSchema, type SemaforoConfigInput } from "@/modules/configuracion/schemas/semaforo-config-schema";
import { CODE_SEMAFORO_DEFAULT } from "@/modules/asignaciones/semaforo";

/** Lectura interna (sin auth): usada por el cálculo del semáforo en asignaciones. */
export async function configSemaforoVigente(): Promise<SemaforoConfig> {
  return getSemaforoConfig(prisma);
}

/** Lectura para la pantalla de configuración (exige permiso). */
export async function getSemaforoConfigAdmin(): Promise<SemaforoConfig> {
  await requirePermission("configuracion.gestionar");
  return getSemaforoConfig(prisma);
}

/** Actualiza el umbral (valida, persiste y audita dentro de una transacción). */
export async function updateSemaforoConfig(input: SemaforoConfigInput): Promise<void> {
  const actor = await requirePermission("configuracion.gestionar");
  const data = semaforoConfigSchema.parse(input);
  await prisma.$transaction(async (tx) => {
    const { before, after } = await upsertSemaforoConfig(data.umbralProximoPorcentaje, tx);
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "UPDATE",
      entity: "ConfiguracionSemaforo",
      entityId: CODE_SEMAFORO_DEFAULT,
      before: before === null ? null : { umbralProximoPorcentaje: before },
      after: { umbralProximoPorcentaje: after },
    });
  });
}
