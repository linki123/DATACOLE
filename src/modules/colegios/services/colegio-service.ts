import { prisma } from "@/lib/prisma";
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
import type { ColegioInput } from "@/modules/colegios/schemas/colegio-schema";
import type { ColegioDetail, ColegioListFilters, ColegioListItem } from "@/modules/colegios/types";

async function assertEstadoValido(estadoId?: string): Promise<void> {
  if (!estadoId) return;
  const estado = await findEstadoById(estadoId);
  if (!estado) {
    throw new ValidationError("El estado indicado no existe o fue eliminado.");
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

export async function createColegio(input: ColegioInput): Promise<{ id: string }> {
  const actor = await requirePermission("colegios.crear");
  await assertEstadoValido(input.estadoId);

  return prisma.$transaction(async (tx) => {
    const colegio = await colegioRepo.createColegio(tx, input);
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "INSERT",
      entity: "Colegio",
      entityId: colegio.id,
      after: { nombre: input.nombre, estadoId: input.estadoId ?? null, ciudad: input.ciudad ?? null, activo: true },
    });
    return colegio;
  });
}

export async function updateColegio(id: string, input: ColegioInput): Promise<void> {
  const actor = await requirePermission("colegios.editar");
  const before = await colegioRepo.findColegioDetail(id);
  if (!before) {
    throw new NotFoundError("El colegio no existe.");
  }
  await assertEstadoValido(input.estadoId);

  await prisma.$transaction(async (tx) => {
    await colegioRepo.updateColegio(tx, id, input);
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "UPDATE",
      entity: "Colegio",
      entityId: id,
      before: { nombre: before.nombre, estadoId: before.estadoId, ciudad: before.ciudad },
      after: { nombre: input.nombre, estadoId: input.estadoId ?? null, ciudad: input.ciudad ?? null },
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
