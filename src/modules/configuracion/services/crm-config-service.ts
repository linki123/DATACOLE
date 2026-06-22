import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import * as repo from "@/modules/configuracion/repositories/crm-config-repository";
import type {
  ModalidadCreateInput,
  ModalidadUpdateInput,
  TipoContactoCreateInput,
  TipoContactoUpdateInput,
} from "@/modules/configuracion/schemas/crm-config-schema";

const CONFIG = "configuracion.gestionar";
function isDuplicate(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function getCrmConfig() {
  await requirePermission(CONFIG);
  const [tiposContacto, modalidades] = await Promise.all([repo.listTiposContacto(), repo.listModalidades()]);
  return { tiposContacto, modalidades };
}

// ---- Tipos de contacto ----
export async function createTipoContacto(input: TipoContactoCreateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  try {
    await prisma.$transaction(async (tx) => {
      const t = await tx.tipoContacto.create({ data: input, select: { id: true } });
      await recordAudit(tx, { actorUserId: actor.id, action: "INSERT", entity: "TipoContacto", entityId: t.id, after: input });
    });
  } catch (e) {
    if (isDuplicate(e)) throw new ConflictError("Ya existe un tipo de contacto con ese código.");
    throw e;
  }
}

export async function updateTipoContacto(id: string, input: TipoContactoUpdateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.tipoContacto.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("El tipo de contacto no existe.");
    await tx.tipoContacto.update({ where: { id }, data: input });
    await recordAudit(tx, { actorUserId: actor.id, action: "UPDATE", entity: "TipoContacto", entityId: id, after: input });
  });
}

export async function softDeleteTipoContacto(id: string): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.tipoContacto.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("El tipo de contacto no existe.");
    await tx.tipoContacto.update({ where: { id }, data: { deletedAt: new Date(), activo: false } });
    await recordAudit(tx, { actorUserId: actor.id, action: "SOFT_DELETE", entity: "TipoContacto", entityId: id });
  });
}

// ---- Modalidades ----
export async function createModalidad(input: ModalidadCreateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  try {
    await prisma.$transaction(async (tx) => {
      const m = await tx.modalidadReunion.create({ data: input, select: { id: true } });
      await recordAudit(tx, { actorUserId: actor.id, action: "INSERT", entity: "ModalidadReunion", entityId: m.id, after: input });
    });
  } catch (e) {
    if (isDuplicate(e)) throw new ConflictError("Ya existe una modalidad con ese código.");
    throw e;
  }
}

export async function updateModalidad(id: string, input: ModalidadUpdateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.modalidadReunion.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("La modalidad no existe.");
    await tx.modalidadReunion.update({ where: { id }, data: input });
    await recordAudit(tx, { actorUserId: actor.id, action: "UPDATE", entity: "ModalidadReunion", entityId: id, after: input });
  });
}

export async function softDeleteModalidad(id: string): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.modalidadReunion.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("La modalidad no existe.");
    await tx.modalidadReunion.update({ where: { id }, data: { deletedAt: new Date(), activo: false } });
    await recordAudit(tx, { actorUserId: actor.id, action: "SOFT_DELETE", entity: "ModalidadReunion", entityId: id });
  });
}
