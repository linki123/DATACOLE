import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { NotFoundError, ValidationError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/rbac";
import { getStorageProvider } from "@/lib/storage";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { resolverRestriccionAsesor } from "@/modules/asesores/isolation";
import { getPlanAccesible } from "@/modules/recuperacion/repositories/plan-repository";
import { subirEvidenciaCore, type ArchivoEntrada } from "@/modules/evidencias/upload-core";
import * as repo from "@/modules/evidencias/repositories/evidencia-repository";

async function restriccionDe(actor: CurrentUser): Promise<string | undefined> {
  const r = await resolverRestriccionAsesor(actor);
  if (r === "none") throw new NotFoundError("El recurso no existe.");
  return r;
}

export type SubirEvidenciaInput = {
  planId: string;
  tareaId?: string;
  file: ArchivoEntrada;
};

export async function subirEvidencia(input: SubirEvidenciaInput): Promise<{ id: string }> {
  const actor = await requirePermission("evidencias.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);

  const plan = await getPlanAccesible(input.planId, prisma, { restrictToAsesorProfileId });
  if (!plan) throw new NotFoundError("El plan no existe.");

  // La tarea (si se indica) debe pertenecer al MISMO plan.
  if (input.tareaId) {
    const pertenece = await repo.tareaPerteneceAlPlan(input.tareaId, input.planId, prisma);
    if (!pertenece) throw new ValidationError("La tarea indicada no pertenece a este plan.");
  }

  return subirEvidenciaCore(
    getStorageProvider(),
    (data) =>
      prisma.$transaction(async (tx) => {
        const evidencia = await repo.createEvidencia(tx, {
          planId: input.planId,
          tareaId: input.tareaId ?? null,
          nombre: data.nombre,
          tipoMime: data.tipoMime,
          tamanoBytes: data.tamanoBytes,
          storageKey: data.storageKey,
          subidoPorUserId: actor.id,
        });
        await recordAudit(tx, {
          actorUserId: actor.id,
          action: "INSERT",
          entity: "EvidenciaPlan",
          entityId: evidencia.id,
          after: { planId: input.planId, tareaId: input.tareaId ?? null, nombre: data.nombre, tipoMime: data.tipoMime, tamanoBytes: data.tamanoBytes },
        });
        return evidencia;
      }),
    input.file,
  );
}

export type EvidenciaDescarga = { nombre: string; tipoMime: string; buffer: Buffer };

export async function descargarEvidencia(id: string): Promise<EvidenciaDescarga> {
  const actor = await requirePermission("recuperacion.ver");
  const restrictToAsesorProfileId = await restriccionDe(actor);

  const evidencia = await repo.getById(id);
  if (!evidencia || evidencia.deletedAt) throw new NotFoundError("La evidencia no existe.");

  const plan = await getPlanAccesible(evidencia.planId, prisma, { restrictToAsesorProfileId });
  if (!plan) throw new NotFoundError("La evidencia no existe.");

  const buffer = await getStorageProvider().get(evidencia.storageKey);
  return { nombre: evidencia.nombre, tipoMime: evidencia.tipoMime, buffer };
}

export async function eliminarEvidencia(id: string): Promise<void> {
  const actor = await requirePermission("evidencias.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);

  const evidencia = await repo.getById(id);
  if (!evidencia || evidencia.deletedAt) throw new NotFoundError("La evidencia no existe.");
  const plan = await getPlanAccesible(evidencia.planId, prisma, { restrictToAsesorProfileId });
  if (!plan) throw new NotFoundError("La evidencia no existe.");

  await prisma.$transaction(async (tx) => {
    await repo.softDelete(tx, id);
    await recordAudit(tx, { actorUserId: actor.id, action: "SOFT_DELETE", entity: "EvidenciaPlan", entityId: id });
  });
}
