import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { NotFoundError, ValidationError } from "@/lib/errors";
import {
  buildPaginatedResult,
  normalizePagination,
  type PaginatedResult,
  type PaginationInput,
} from "@/lib/pagination";
import type { CurrentUser } from "@/lib/rbac";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { ROLE_ASESOR } from "@/modules/rbac/constants";
import { findActiveProfileByUserId } from "@/modules/asesores/repositories/asesor-repository";
import { findEstadoById } from "@/modules/configuracion/repositories/estado-repository";
import * as colegioRepo from "@/modules/colegios/repositories/colegio-repository";
import { generarPlanEnTx } from "@/modules/recuperacion/services/plan-service";
import type { ColegioInput } from "@/modules/colegios/schemas/colegio-schema";
import type { ColegioDetail, ColegioListFilters, ColegioListItem } from "@/modules/colegios/types";

async function assertEstadoValido(estadoId?: string): Promise<void> {
  if (!estadoId) return;
  const estado = await findEstadoById(estadoId);
  if (!estado) {
    throw new ValidationError("El estado indicado no existe o fue eliminado.");
  }
}

/** El `codigo` institucional debe ser único (clave estable de idempotencia). */
async function assertCodigoLibre(codigo: string | undefined, excludeId?: string): Promise<void> {
  if (!codigo) return;
  const existente = await colegioRepo.findByCodigo(prisma, codigo);
  if (existente && existente.id !== excludeId) {
    throw new ValidationError(`El código "${codigo}" ya está en uso por otro colegio.`);
  }
}

/**
 * Aislamiento: si el actor tiene rol ASESOR, devuelve el id de su perfil activo
 * para restringir las consultas a sus colegios asignados. `"none"` indica que es
 * asesor pero sin perfil activo (no ve ningún colegio). `undefined` = sin
 * restricción (otros roles con `colegios.ver`).
 */
async function resolverRestriccionAsesor(actor: CurrentUser): Promise<string | "none" | undefined> {
  if (actor.role.code !== ROLE_ASESOR) return undefined;
  const profile = await findActiveProfileByUserId(actor.id);
  return profile ? profile.id : "none";
}

export async function listColegios(input: {
  filters: ColegioListFilters;
  pagination: PaginationInput;
  sort?: import("@/modules/colegios/repositories/colegio-repository").ColegioSort;
}): Promise<PaginatedResult<ColegioListItem>> {
  const actor = await requirePermission("colegios.ver");
  const pagination = normalizePagination(input.pagination);
  const restriccion = await resolverRestriccionAsesor(actor);
  if (restriccion === "none") {
    return buildPaginatedResult<ColegioListItem>([], 0, pagination);
  }
  const { items, total } = await colegioRepo.listColegios(input.filters, pagination, prisma, {
    restrictToAsesorProfileId: restriccion,
    sort: input.sort,
  });
  return buildPaginatedResult(items, total, pagination);
}

export async function getColegioDetail(id: string): Promise<ColegioDetail> {
  const actor = await requirePermission("colegios.ver");
  const restriccion = await resolverRestriccionAsesor(actor);
  if (restriccion === "none") {
    throw new NotFoundError("El colegio no existe.");
  }
  const colegio = await colegioRepo.findColegioDetail(id, prisma, {
    restrictToAsesorProfileId: restriccion,
  });
  if (!colegio) {
    throw new NotFoundError("El colegio no existe.");
  }
  return colegio;
}

/**
 * Crea el colegio + su plan automático DENTRO de la transacción recibida (sin abrir
 * otra). Reutilizable por la creación individual y por la importación masiva (donde
 * colegio + plan + asignación deben ser atómicos por fila). No realiza autorización.
 */
export async function crearColegioEnTx(
  tx: Prisma.TransactionClient,
  input: { data: ColegioInput; actorUserId: string | null },
): Promise<{ id: string }> {
  const colegio = await colegioRepo.createColegio(tx, input.data);
  await recordAudit(tx, {
    actorUserId: input.actorUserId,
    action: "INSERT",
    entity: "Colegio",
    entityId: colegio.id,
    after: { codigo: input.data.codigo ?? null, nombre: input.data.nombre, estadoId: input.data.estadoId ?? null, ciudad: input.data.ciudad ?? null, activo: true },
  });
  // El plan de recuperación se crea junto con el colegio (misma transacción): copia
  // las inducciones oficiales y queda listo para trabajar. Sin apertura manual.
  await generarPlanEnTx(tx, { colegioId: colegio.id, diagnosticoId: null, nivelCode: null, actorUserId: input.actorUserId });
  return colegio;
}

export async function createColegio(input: ColegioInput): Promise<{ id: string }> {
  const actor = await requirePermission("colegios.crear");
  await assertEstadoValido(input.estadoId);
  await assertCodigoLibre(input.codigo);
  return prisma.$transaction((tx) => crearColegioEnTx(tx, { data: input, actorUserId: actor.id }));
}

export async function updateColegio(id: string, input: ColegioInput): Promise<void> {
  const actor = await requirePermission("colegios.editar");
  const before = await colegioRepo.findColegioDetail(id);
  if (!before) {
    throw new NotFoundError("El colegio no existe.");
  }
  await assertEstadoValido(input.estadoId);
  await assertCodigoLibre(input.codigo, id);

  await prisma.$transaction(async (tx) => {
    await colegioRepo.updateColegio(tx, id, input);
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "UPDATE",
      entity: "Colegio",
      entityId: id,
      before: { codigo: before.codigo, nombre: before.nombre, estadoId: before.estadoId, ciudad: before.ciudad },
      after: { codigo: input.codigo ?? null, nombre: input.nombre, estadoId: input.estadoId ?? null, ciudad: input.ciudad ?? null },
    });
  });
}

export async function setColegioActive(id: string, activo: boolean): Promise<void> {
  const actor = await requirePermission("colegios.desactivar");
  const before = await colegioRepo.findColegioDetail(id);
  if (!before) {
    throw new NotFoundError("El colegio no existe.");
  }
  if (before.activo === activo) {
    return;
  }

  await prisma.$transaction(async (tx) => {
    await colegioRepo.setActive(tx, id, activo);
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "UPDATE",
      entity: "Colegio",
      entityId: id,
      before: { activo: before.activo },
      after: { activo },
    });
  });
}

export async function softDeleteColegio(id: string): Promise<void> {
  const actor = await requirePermission("colegios.desactivar");
  const before = await colegioRepo.findColegioDetail(id);
  if (!before) {
    throw new NotFoundError("El colegio no existe.");
  }

  await prisma.$transaction(async (tx) => {
    await colegioRepo.softDeleteColegio(tx, id);
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "SOFT_DELETE",
      entity: "Colegio",
      entityId: id,
      before: { nombre: before.nombre, activo: before.activo },
    });
  });
}
