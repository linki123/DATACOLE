import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import * as repo from "@/modules/metas/repositories/meta-repository";
import { catalogoMetricas, resolverMetrica } from "@/modules/metas/metrica-registry";
import type { MetaInput, MetaUpdateInput } from "@/modules/metas/schemas/meta-schema";
import type { MetaConfig } from "@/modules/metas/types";

export async function getMetasConfig(): Promise<{ metas: MetaConfig[]; metricas: ReturnType<typeof catalogoMetricas> }> {
  await requirePermission("metas.configurar");
  const metas = await repo.listMetas(prisma);
  return { metas, metricas: catalogoMetricas() };
}

function toWrite(input: MetaInput) {
  return {
    code: input.code,
    nombre: input.nombre,
    descripcion: input.descripcion ?? null,
    periodicidad: input.periodicidad,
    tipoMedicion: input.tipoMedicion,
    unidad: input.unidad ?? null,
    valorMinimo: input.valorMinimo,
    valorObjetivo: input.valorObjetivo,
    valorMaximo: input.valorMaximo,
    alcance: input.alcance,
    rolCode: input.rolCode ?? null,
    metricaCode: input.metricaCode,
    orden: input.orden,
    activa: input.activa,
  };
}

export async function crearMeta(input: MetaInput): Promise<{ id: string }> {
  const actor = await requirePermission("metas.configurar");
  // La métrica debe pertenecer al registro CERRADO (no se inventan fuentes).
  if (!resolverMetrica(input.metricaCode)) throw new ValidationError("La métrica seleccionada no existe en el registro del sistema.");
  if (await repo.findByCode(input.code)) throw new ConflictError(`Ya existe una meta con el código "${input.code}".`);
  return prisma.$transaction(async (tx) => {
    const created = await repo.createMeta(tx, toWrite(input));
    await recordAudit(tx, { actorUserId: actor.id, action: "INSERT", entity: "Meta", entityId: created.id, after: { code: input.code, metricaCode: input.metricaCode } });
    return created;
  });
}

export async function actualizarMeta(id: string, input: MetaUpdateInput): Promise<void> {
  const actor = await requirePermission("metas.configurar");
  const meta = await repo.getMetaById(id);
  if (!meta) throw new NotFoundError("La meta no existe.");
  await prisma.$transaction(async (tx) => {
    await repo.updateMeta(tx, id, {
      nombre: input.nombre,
      descripcion: input.descripcion ?? null,
      periodicidad: input.periodicidad,
      tipoMedicion: input.tipoMedicion,
      unidad: input.unidad ?? null,
      valorMinimo: input.valorMinimo,
      valorObjetivo: input.valorObjetivo,
      valorMaximo: input.valorMaximo,
      alcance: input.alcance,
      rolCode: input.rolCode ?? null,
      orden: input.orden,
      activa: input.activa,
    });
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "UPDATE",
      entity: "Meta",
      entityId: id,
      before: { objetivo: meta.valorObjetivo, activa: meta.activa },
      after: { objetivo: input.valorObjetivo, activa: input.activa },
    });
  });
}

export async function eliminarMeta(id: string): Promise<void> {
  const actor = await requirePermission("metas.configurar");
  const meta = await repo.getMetaById(id);
  if (!meta) throw new NotFoundError("La meta no existe.");
  await prisma.$transaction(async (tx) => {
    await repo.softDeleteMeta(tx, id);
    await recordAudit(tx, { actorUserId: actor.id, action: "SOFT_DELETE", entity: "Meta", entityId: id });
  });
}
