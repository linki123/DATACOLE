import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import * as repo from "@/modules/configuracion/repositories/estado-repository";
import {
  createEstadoColegioSchema,
  updateEstadoColegioSchema,
  type CreateEstadoColegioInput,
  type UpdateEstadoColegioInput,
} from "@/modules/configuracion/schemas/estado-colegio-schema";

/**
 * CRUD de estados operativos del colegio (Fase 10). `EstadoColegio` es la etapa de
 * negocio, distinta de `Colegio.activo` (habilitación técnica del registro).
 * Reglas: `code` estable (solo al crear), no se puede ELIMINAR un estado en uso, y
 * desactivar lo oculta para nuevas selecciones pero lo conserva en colegios que ya
 * lo usan (sin reasignar). Toda mutación se audita dentro de una transacción.
 */

export async function listEstadosColegio(): Promise<repo.EstadoAdminRow[]> {
  await requirePermission("configuracion.gestionar");
  return repo.listEstadosAdmin(prisma);
}

export async function createEstadoColegio(input: CreateEstadoColegioInput): Promise<{ id: string }> {
  const actor = await requirePermission("configuracion.gestionar");
  const data = createEstadoColegioSchema.parse(input);
  try {
    return await prisma.$transaction(async (tx) => {
      const created = await repo.createEstado({ ...data, activo: true }, tx);
      await recordAudit(tx, {
        actorUserId: actor.id,
        action: "INSERT",
        entity: "EstadoColegio",
        entityId: created.id,
        after: { code: data.code, nombre: data.nombre, orden: data.orden, activo: true },
      });
      return created;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("Ya existe un estado con ese código.");
    }
    throw error;
  }
}

export async function updateEstadoColegio(input: UpdateEstadoColegioInput): Promise<void> {
  const actor = await requirePermission("configuracion.gestionar");
  const data = updateEstadoColegioSchema.parse(input);
  await prisma.$transaction(async (tx) => {
    const before = await repo.findEstadoFull(data.id, tx);
    if (!before) throw new NotFoundError("El estado no existe.");
    // `code` NO se modifica (estable). Desactivar se permite aunque esté en uso:
    // solo deja de ofrecerse para nuevas selecciones (no reasigna colegios).
    await repo.updateEstado(data.id, { nombre: data.nombre, descripcion: data.descripcion, orden: data.orden, activo: data.activo }, tx);
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "UPDATE",
      entity: "EstadoColegio",
      entityId: data.id,
      before: { nombre: before.nombre, descripcion: before.descripcion, orden: before.orden, activo: before.activo },
      after: { nombre: data.nombre, descripcion: data.descripcion, orden: data.orden, activo: data.activo },
    });
  });
}

export async function eliminarEstadoColegio(id: string): Promise<void> {
  const actor = await requirePermission("configuracion.gestionar");
  await prisma.$transaction(async (tx) => {
    const before = await repo.findEstadoFull(id, tx);
    if (!before) throw new NotFoundError("El estado no existe.");
    const enUso = await repo.countColegiosUsandoEstado(id, tx);
    if (enUso > 0) {
      throw new ConflictError(`No se puede eliminar: ${enUso} colegio(s) usan este estado. Desactívalo en su lugar.`);
    }
    await repo.softDeleteEstado(id, tx);
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "SOFT_DELETE",
      entity: "EstadoColegio",
      entityId: id,
      before: { code: before.code, nombre: before.nombre, activo: before.activo },
    });
  });
}
