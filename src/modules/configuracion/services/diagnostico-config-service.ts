import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { round2, validarRangos } from "@/modules/diagnosticos/calculo";
import * as repo from "@/modules/configuracion/repositories/diagnostico-config-repository";
import type {
  CalificacionCreateInput,
  CalificacionUpdateInput,
  CriterioCreateInput,
  CriterioUpdateInput,
  ModuloCreateInput,
  ModuloUpdateInput,
  RangoBulkInput,
  RangoCreateInput,
} from "@/modules/configuracion/schemas/diagnostico-config-schema";

const CONFIG = "configuracion.gestionar";

function isDuplicate(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/** Lectura completa para la pantalla de configuración (admin). */
export async function getDiagnosticoConfig() {
  await requirePermission(CONFIG);
  const [calificaciones, modulos, criterios, rangos] = await Promise.all([
    repo.listCalificaciones(),
    repo.listModulos(),
    repo.listCriterios(),
    repo.listRangos(),
  ]);
  return { calificaciones, modulos, criterios, rangos };
}

// ===================== Calificaciones =====================

export async function createCalificacion(input: CalificacionCreateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  try {
    await prisma.$transaction(async (tx) => {
      const c = await tx.calificacion.create({
        data: { code: input.code, etiqueta: input.etiqueta, valor: input.valor, orden: input.orden, activo: input.activo },
        select: { id: true },
      });
      await recordAudit(tx, { actorUserId: actor.id, action: "INSERT", entity: "Calificacion", entityId: c.id, after: input });
    });
  } catch (error) {
    if (isDuplicate(error)) throw new ConflictError("Ya existe una calificación con ese código.");
    throw error;
  }
}

export async function updateCalificacion(id: string, input: CalificacionUpdateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.calificacion.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("La calificación no existe.");
    await tx.calificacion.update({ where: { id }, data: { etiqueta: input.etiqueta, valor: input.valor, orden: input.orden, activo: input.activo } });
    await recordAudit(tx, { actorUserId: actor.id, action: "UPDATE", entity: "Calificacion", entityId: id, after: input });
  });
}

export async function softDeleteCalificacion(id: string): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.calificacion.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("La calificación no existe.");
    await tx.calificacion.update({ where: { id }, data: { deletedAt: new Date(), activo: false } });
    await recordAudit(tx, { actorUserId: actor.id, action: "SOFT_DELETE", entity: "Calificacion", entityId: id });
  });
}

// ===================== Módulos =====================

export async function createModulo(input: ModuloCreateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  try {
    await prisma.$transaction(async (tx) => {
      const m = await tx.moduloDiagnostico.create({
        data: { code: input.code, nombre: input.nombre, descripcion: input.descripcion ?? null, orden: input.orden, activo: input.activo },
        select: { id: true },
      });
      await recordAudit(tx, {
        actorUserId: actor.id,
        action: "INSERT",
        entity: "ModuloDiagnostico",
        entityId: m.id,
        after: { code: input.code, nombre: input.nombre, descripcion: input.descripcion ?? null, orden: input.orden, activo: input.activo },
      });
    });
  } catch (error) {
    if (isDuplicate(error)) throw new ConflictError("Ya existe un módulo con ese código.");
    throw error;
  }
}

export async function updateModulo(id: string, input: ModuloUpdateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.moduloDiagnostico.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("El módulo no existe.");
    await tx.moduloDiagnostico.update({ where: { id }, data: { nombre: input.nombre, descripcion: input.descripcion ?? null, orden: input.orden, activo: input.activo } });
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "UPDATE",
      entity: "ModuloDiagnostico",
      entityId: id,
      after: { nombre: input.nombre, descripcion: input.descripcion ?? null, orden: input.orden, activo: input.activo },
    });
  });
}

export async function softDeleteModulo(id: string): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.moduloDiagnostico.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("El módulo no existe.");
    // Soft delete en cascada lógica: sus criterios también quedan inactivos/eliminados.
    await tx.criterioDiagnostico.updateMany({ where: { moduloId: id, deletedAt: null }, data: { deletedAt: new Date(), activo: false } });
    await tx.moduloDiagnostico.update({ where: { id }, data: { deletedAt: new Date(), activo: false } });
    await recordAudit(tx, { actorUserId: actor.id, action: "SOFT_DELETE", entity: "ModuloDiagnostico", entityId: id });
  });
}

// ===================== Criterios =====================

export async function createCriterio(input: CriterioCreateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  const modulo = await repo.findModuloById(input.moduloId);
  if (!modulo) throw new ValidationError("El módulo seleccionado no existe o fue eliminado.");
  try {
    await prisma.$transaction(async (tx) => {
      const c = await tx.criterioDiagnostico.create({
        data: {
          code: input.code,
          moduloId: input.moduloId,
          nombre: input.nombre,
          descripcion: input.descripcion ?? null,
          peso: input.peso,
          orden: input.orden,
          activo: input.activo,
        },
        select: { id: true },
      });
      await recordAudit(tx, {
        actorUserId: actor.id,
        action: "INSERT",
        entity: "CriterioDiagnostico",
        entityId: c.id,
        after: { code: input.code, moduloId: input.moduloId, nombre: input.nombre, descripcion: input.descripcion ?? null, peso: input.peso, orden: input.orden, activo: input.activo },
      });
    });
  } catch (error) {
    if (isDuplicate(error)) throw new ConflictError("Ya existe un criterio con ese código.");
    throw error;
  }
}

export async function updateCriterio(id: string, input: CriterioUpdateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  const modulo = await repo.findModuloById(input.moduloId);
  if (!modulo) throw new ValidationError("El módulo seleccionado no existe o fue eliminado.");
  await prisma.$transaction(async (tx) => {
    const before = await tx.criterioDiagnostico.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("El criterio no existe.");
    await tx.criterioDiagnostico.update({
      where: { id },
      data: { moduloId: input.moduloId, nombre: input.nombre, descripcion: input.descripcion ?? null, peso: input.peso, orden: input.orden, activo: input.activo },
    });
    await recordAudit(tx, {
      actorUserId: actor.id,
      action: "UPDATE",
      entity: "CriterioDiagnostico",
      entityId: id,
      after: { moduloId: input.moduloId, nombre: input.nombre, descripcion: input.descripcion ?? null, peso: input.peso, orden: input.orden, activo: input.activo },
    });
  });
}

export async function softDeleteCriterio(id: string): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.criterioDiagnostico.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!before) throw new NotFoundError("El criterio no existe.");
    await tx.criterioDiagnostico.update({ where: { id }, data: { deletedAt: new Date(), activo: false } });
    await recordAudit(tx, { actorUserId: actor.id, action: "SOFT_DELETE", entity: "CriterioDiagnostico", entityId: id });
  });
}

// ===================== Rangos de salud =====================

/** Un rango nuevo se crea INACTIVO para no romper la continuidad; se integra al guardar en bloque. */
export async function createRango(input: RangoCreateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  if (round2(input.min) > round2(input.max)) throw new ValidationError("El mínimo no puede superar al máximo.");
  try {
    await prisma.$transaction(async (tx) => {
      const r = await tx.rangoSalud.create({
        data: { code: input.code, nombre: input.nombre, minPorcentaje: round2(input.min), maxPorcentaje: round2(input.max), orden: input.orden, activo: false },
        select: { id: true },
      });
      await recordAudit(tx, { actorUserId: actor.id, action: "INSERT", entity: "RangoSalud", entityId: r.id, after: { ...input, activo: false } });
    });
  } catch (error) {
    if (isDuplicate(error)) throw new ConflictError("Ya existe un rango con ese código.");
    throw error;
  }
}

/** Guardado en bloque: valida el conjunto ACTIVO como un todo (continuidad 0-100). */
export async function saveRangosBulk(input: RangoBulkInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  const rows = input.rangos.map((r) => ({ ...r, min: round2(r.min), max: round2(r.max) }));
  for (const r of rows) {
    if (r.min > r.max) throw new ValidationError(`El rango "${r.nombre}" tiene un mínimo mayor que su máximo.`);
  }
  const activos = rows.filter((r) => r.activo);
  const validacion = validarRangos(activos);
  if (!validacion.ok) throw new ValidationError(validacion.error);

  await prisma.$transaction(async (tx) => {
    for (const r of rows) {
      const existing = await tx.rangoSalud.findFirst({ where: { id: r.id, deletedAt: null }, select: { id: true } });
      if (!existing) throw new NotFoundError("Uno de los rangos ya no existe.");
      await tx.rangoSalud.update({
        where: { id: r.id },
        data: { nombre: r.nombre, minPorcentaje: r.min, maxPorcentaje: r.max, orden: r.orden, activo: r.activo },
      });
    }
    await recordAudit(tx, { actorUserId: actor.id, action: "UPDATE", entity: "RangoSalud", entityId: null, after: { rangos: rows.length } });
  });
}

export async function softDeleteRango(id: string): Promise<void> {
  const actor = await requirePermission(CONFIG);
  await prisma.$transaction(async (tx) => {
    const before = await tx.rangoSalud.findFirst({ where: { id, deletedAt: null }, select: { id: true, activo: true } });
    if (!before) throw new NotFoundError("El rango no existe.");
    if (before.activo) {
      // Validar que el conjunto activo restante siga siendo continuo.
      const restantes = await tx.rangoSalud.findMany({
        where: { activo: true, deletedAt: null, id: { not: id } },
        select: { minPorcentaje: true, maxPorcentaje: true },
      });
      const validacion = validarRangos(restantes.map((r) => ({ min: Number(r.minPorcentaje), max: Number(r.maxPorcentaje) })));
      if (!validacion.ok) {
        throw new ConflictError("No puedes eliminar este rango activo: dejaría la cobertura 0-100 incompleta.");
      }
    }
    await tx.rangoSalud.update({ where: { id }, data: { deletedAt: new Date(), activo: false } });
    await recordAudit(tx, { actorUserId: actor.id, action: "SOFT_DELETE", entity: "RangoSalud", entityId: id });
  });
}
