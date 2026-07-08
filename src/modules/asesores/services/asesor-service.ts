import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import * as asesorRepo from "@/modules/asesores/repositories/asesor-repository";
import { MAX_COLEGIOS_LIMITE } from "@/modules/asesores/schemas/asesor-schema";

const TX_OPTS = { timeout: 10_000, maxWait: 5_000 } as const;

/**
 * Núcleo transaccional para actualizar el límite de colegios de un asesor
 * (parametrizado por cliente para poder probarse). Valida el rango, comprueba que
 * el asesor exista y esté activo, actualiza y audita dentro de la misma transacción.
 * No-op seguro cuando el valor no cambia.
 */
export async function actualizarMaxColegiosCore(
  client: PrismaClient,
  input: { asesorProfileId: string; maxColegios: number; actorUserId: string | null },
): Promise<void> {
  if (!Number.isInteger(input.maxColegios) || input.maxColegios < 1 || input.maxColegios > MAX_COLEGIOS_LIMITE) {
    throw new ValidationError(`El máximo de colegios debe ser un entero entre 1 y ${MAX_COLEGIOS_LIMITE}.`);
  }
  await client.$transaction(async (tx) => {
    const asesor = await asesorRepo.findAsesorById(input.asesorProfileId, tx);
    if (!asesor) {
      throw new NotFoundError("El asesor no existe.");
    }
    if (asesor.maxColegios === input.maxColegios) {
      return; // no-op: sin cambios, no se audita.
    }
    await asesorRepo.updateMaxColegios(tx, input.asesorProfileId, input.maxColegios);
    await recordAudit(tx, {
      actorUserId: input.actorUserId,
      action: "UPDATE",
      entity: "AsesorProfile",
      entityId: input.asesorProfileId,
      before: { maxColegios: asesor.maxColegios },
      after: { maxColegios: input.maxColegios },
    });
  }, TX_OPTS);
}

/** Punto de entrada con autorización en servidor (permiso `asesores.gestionar`). */
export async function actualizarMaxColegios(input: { asesorProfileId: string; maxColegios: number }): Promise<void> {
  const actor = await requirePermission("asesores.gestionar");
  await actualizarMaxColegiosCore(prisma, { ...input, actorUserId: actor.id });
}
