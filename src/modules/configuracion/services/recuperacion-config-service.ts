import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import * as repo from "@/modules/configuracion/repositories/recuperacion-config-repository";
import type {
  EstadoTareaCreateInput,
  EstadoTareaUpdateInput,
  InduccionCreateInput,
  InduccionUpdateInput,
  TareaInduccionCreateInput,
  TareaInduccionUpdateInput,
} from "@/modules/configuracion/schemas/recuperacion-config-schema";

const CONFIG = "configuracion.gestionar";

function isDuplicate(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function getRecuperacionConfig() {
  await requirePermission(CONFIG);
  const [inducciones, estadosTarea] = await Promise.all([repo.listInducciones(), repo.listEstadosTarea()]);
  return { inducciones, estadosTarea };
}

// ---- Inducciones ----
export async function createInduccion(input: InduccionCreateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  try {
    await prisma.$transaction(async (tx) => {
      const i = await tx.induccion.create({
        data: { code: input.code, nombre: input.nombre, descripcion: input.descripcion ?? null, orden: input.orden, activo: input.activo },
        select: { id: true },
      });
      await recordAudit(tx, {
        actorUserId: actor.id,
        action: "INSERT",
        entity: "Induccion",
        entityId: i.id,
        after: { code: input.code, nombre: input.nombre, orden: input.orden, activo: input.activo },
      });
    });
  } catch (e) {
    if (isDuplicate(e)) throw new ConflictError("Ya existe una inducción con ese código.");
    throw e;
  }
}

export async function updateInduccion(id: string, input: InduccionUpdateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.induccion.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("La inducción no existe.");
    await tx.induccion.update({ where: { id }, data: { nombre: input.nombre, descripcion: input.descripcion ?? null, orden: input.orden, activo: input.activo } });
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "UPDATE",
      entity: "Induccion",
      entityId: id,
      after: { nombre: input.nombre, orden: input.orden, activo: input.activo },
    });
  });
}

export async function softDeleteInduccion(id: string): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.induccion.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("La inducción no existe.");
    await tx.tareaInduccion.updateMany({ where: { induccionId: id, deletedAt: null }, data: { deletedAt: new Date() } });
    await tx.induccion.update({ where: { id }, data: { deletedAt: new Date(), activo: false } });
    await recordAudit(tx, { actorUserId: actor.id, action: "SOFT_DELETE", entity: "Induccion", entityId: id });
  });
}

// ---- Tareas plantilla ----
export async function createTareaInduccion(input: TareaInduccionCreateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  const induccion = await repo.findInduccionById(input.induccionId);
  if (!induccion) throw new ValidationError("La inducción seleccionada no existe o fue eliminada.");
  await prisma.$transaction(async (tx) => {
    const t = await tx.tareaInduccion.create({
      data: { induccionId: input.induccionId, titulo: input.titulo, descripcion: input.descripcion ?? null, peso: input.peso, orden: input.orden },
      select: { id: true },
    });
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "INSERT",
      entity: "TareaInduccion",
      entityId: t.id,
      after: { induccionId: input.induccionId, titulo: input.titulo, peso: input.peso, orden: input.orden },
    });
  });
}

export async function updateTareaInduccion(id: string, input: TareaInduccionUpdateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.tareaInduccion.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("La tarea plantilla no existe.");
    await tx.tareaInduccion.update({ where: { id }, data: { titulo: input.titulo, descripcion: input.descripcion ?? null, peso: input.peso, orden: input.orden } });
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "UPDATE",
      entity: "TareaInduccion",
      entityId: id,
      after: { titulo: input.titulo, peso: input.peso, orden: input.orden },
    });
  });
}

export async function softDeleteTareaInduccion(id: string): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.tareaInduccion.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("La tarea plantilla no existe.");
    await tx.tareaInduccion.update({ where: { id }, data: { deletedAt: new Date() } });
    await recordAudit(tx, { actorUserId: actor.id, action: "SOFT_DELETE", entity: "TareaInduccion", entityId: id });
  });
}

// ---- Estados de tarea ----
export async function createEstadoTarea(input: EstadoTareaCreateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  try {
    await prisma.$transaction(async (tx) => {
      const e = await tx.estadoTarea.create({ data: { code: input.code, nombre: input.nombre, orden: input.orden, activo: input.activo }, select: { id: true } });
      await recordAudit(tx, { actorUserId: actor.id, action: "INSERT", entity: "EstadoTarea", entityId: e.id, after: input });
    });
  } catch (e) {
    if (isDuplicate(e)) throw new ConflictError("Ya existe un estado de tarea con ese código.");
    throw e;
  }
}

export async function updateEstadoTarea(id: string, input: EstadoTareaUpdateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.estadoTarea.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("El estado de tarea no existe.");
    await tx.estadoTarea.update({ where: { id }, data: { nombre: input.nombre, orden: input.orden, activo: input.activo } });
    await recordAudit(tx, { actorUserId: actor.id, action: "UPDATE", entity: "EstadoTarea", entityId: id, after: input });
  });
}

export async function softDeleteEstadoTarea(id: string): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.estadoTarea.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("El estado de tarea no existe.");
    await tx.estadoTarea.update({ where: { id }, data: { deletedAt: new Date(), activo: false } });
    await recordAudit(tx, { actorUserId: actor.id, action: "SOFT_DELETE", entity: "EstadoTarea", entityId: id });
  });
}
