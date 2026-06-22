import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import * as repo from "@/modules/configuracion/repositories/ticket-config-repository";
import type {
  CategoriaCreateInput,
  CategoriaUpdateInput,
  PrioridadCreateInput,
  PrioridadUpdateInput,
  SlaCreateInput,
  SlaUpdateInput,
} from "@/modules/configuracion/schemas/ticket-config-schema";

const CONFIG = "configuracion.gestionar";
function isDuplicate(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}
function nz(v: string | undefined): string | null {
  return v && v !== "" ? v : null;
}

export async function getTicketConfig() {
  await requirePermission(CONFIG);
  const [categorias, prioridades, slaPolicies] = await Promise.all([repo.listCategorias(), repo.listPrioridades(), repo.listSlaPolicies()]);
  return { categorias, prioridades, slaPolicies };
}

// ---- Categorías ----
export async function createCategoria(input: CategoriaCreateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  try {
    await prisma.$transaction(async (tx) => {
      const c = await tx.categoriaTicket.create({ data: input, select: { id: true } });
      await recordAudit(tx, { actorUserId: actor.id, action: "INSERT", entity: "CategoriaTicket", entityId: c.id, after: input });
    });
  } catch (e) {
    if (isDuplicate(e)) throw new ConflictError("Ya existe una categoría con ese código.");
    throw e;
  }
}
export async function updateCategoria(id: string, input: CategoriaUpdateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.categoriaTicket.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("La categoría no existe.");
    await tx.categoriaTicket.update({ where: { id }, data: input });
    await recordAudit(tx, { actorUserId: actor.id, action: "UPDATE", entity: "CategoriaTicket", entityId: id, after: input });
  });
}
export async function softDeleteCategoria(id: string): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.categoriaTicket.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("La categoría no existe.");
    await tx.categoriaTicket.update({ where: { id }, data: { deletedAt: new Date(), activo: false } });
    await recordAudit(tx, { actorUserId: actor.id, action: "SOFT_DELETE", entity: "CategoriaTicket", entityId: id });
  });
}

// ---- Prioridades ----
export async function createPrioridad(input: PrioridadCreateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  try {
    await prisma.$transaction(async (tx) => {
      const p = await tx.prioridad.create({ data: input, select: { id: true } });
      await recordAudit(tx, { actorUserId: actor.id, action: "INSERT", entity: "Prioridad", entityId: p.id, after: input });
    });
  } catch (e) {
    if (isDuplicate(e)) throw new ConflictError("Ya existe una prioridad con ese código.");
    throw e;
  }
}
export async function updatePrioridad(id: string, input: PrioridadUpdateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.prioridad.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("La prioridad no existe.");
    await tx.prioridad.update({ where: { id }, data: input });
    await recordAudit(tx, { actorUserId: actor.id, action: "UPDATE", entity: "Prioridad", entityId: id, after: input });
  });
}
export async function softDeletePrioridad(id: string): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.prioridad.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("La prioridad no existe.");
    await tx.prioridad.update({ where: { id }, data: { deletedAt: new Date(), activo: false } });
    await recordAudit(tx, { actorUserId: actor.id, action: "SOFT_DELETE", entity: "Prioridad", entityId: id });
  });
}

// ---- Políticas SLA ----
async function assertSinAmbiguedad(categoriaId: string | null, prioridadId: string | null, activo: boolean, exceptId?: string): Promise<void> {
  if (!activo) return;
  if (await repo.existeSlaAmbigua(categoriaId, prioridadId, exceptId)) {
    throw new ConflictError("Ya existe una política SLA activa con la misma categoría y prioridad (ambigüedad no permitida).");
  }
}

export async function createSlaPolicy(input: SlaCreateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  const categoriaId = nz(input.categoriaId);
  const prioridadId = nz(input.prioridadId);
  await assertSinAmbiguedad(categoriaId, prioridadId, input.activo);
  try {
    await prisma.$transaction(async (tx) => {
      const s = await tx.slaPolicy.create({
        data: {
          code: input.code,
          nombre: input.nombre,
          categoriaId,
          prioridadId,
          primeraRespuestaHoras: input.primeraRespuestaHoras ?? null,
          resolucionHoras: input.resolucionHoras,
          proximoAVencerHoras: input.proximoAVencerHoras,
          orden: input.orden,
          activo: input.activo,
        },
        select: { id: true },
      });
      await recordAudit(tx, { actorUserId: actor.id, action: "INSERT", entity: "SlaPolicy", entityId: s.id, after: { ...input, categoriaId, prioridadId } });
    });
  } catch (e) {
    if (isDuplicate(e)) throw new ConflictError("Ya existe una política SLA con ese código.");
    throw e;
  }
}

export async function updateSlaPolicy(id: string, input: SlaUpdateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  const categoriaId = nz(input.categoriaId);
  const prioridadId = nz(input.prioridadId);
  await assertSinAmbiguedad(categoriaId, prioridadId, input.activo, id);
  await prisma.$transaction(async (tx) => {
    const before = await tx.slaPolicy.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("La política SLA no existe.");
    await tx.slaPolicy.update({
      where: { id },
      data: {
        nombre: input.nombre,
        categoriaId,
        prioridadId,
        primeraRespuestaHoras: input.primeraRespuestaHoras ?? null,
        resolucionHoras: input.resolucionHoras,
        proximoAVencerHoras: input.proximoAVencerHoras,
        orden: input.orden,
        activo: input.activo,
      },
    });
    await recordAudit(tx, { actorUserId: actor.id, action: "UPDATE", entity: "SlaPolicy", entityId: id, after: { ...input, categoriaId, prioridadId } });
  });
}

export async function softDeleteSlaPolicy(id: string): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.slaPolicy.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("La política SLA no existe.");
    await tx.slaPolicy.update({ where: { id }, data: { deletedAt: new Date(), activo: false } });
    await recordAudit(tx, { actorUserId: actor.id, action: "SOFT_DELETE", entity: "SlaPolicy", entityId: id });
  });
}
