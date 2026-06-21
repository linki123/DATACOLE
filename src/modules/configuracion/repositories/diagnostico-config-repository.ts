import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";
import type { EscalaItem, RangoItem } from "@/modules/diagnosticos/calculo";

/**
 * Repositorio de los catálogos configurables del diagnóstico (Fase 4):
 * calificaciones, módulos, criterios y rangos de salud. Todas las lecturas
 * filtran `deletedAt: null` explícitamente. Los `Decimal` se exponen como number.
 */

// ---------- Calificaciones (escala) ----------

export type CalificacionRow = {
  id: string;
  code: string;
  etiqueta: string;
  valor: number;
  orden: number;
  activo: boolean;
};

export async function listCalificaciones(db: DbClient = prisma): Promise<CalificacionRow[]> {
  return db.calificacion.findMany({
    where: { deletedAt: null },
    select: { id: true, code: true, etiqueta: true, valor: true, orden: true, activo: true },
    orderBy: [{ orden: "asc" }, { code: "asc" }],
  });
}

export async function getEscalaActiva(db: DbClient = prisma): Promise<EscalaItem[]> {
  const rows = await db.calificacion.findMany({
    where: { activo: true, deletedAt: null },
    select: { code: true, etiqueta: true, valor: true, orden: true },
    orderBy: [{ orden: "asc" }, { code: "asc" }],
  });
  return rows.map((r) => ({ code: r.code, etiqueta: r.etiqueta, valor: r.valor, orden: r.orden }));
}

// ---------- Módulos ----------

export type ModuloRow = {
  id: string;
  code: string;
  nombre: string;
  descripcion: string | null;
  orden: number;
  activo: boolean;
};

export async function listModulos(db: DbClient = prisma): Promise<ModuloRow[]> {
  return db.moduloDiagnostico.findMany({
    where: { deletedAt: null },
    select: { id: true, code: true, nombre: true, descripcion: true, orden: true, activo: true },
    orderBy: [{ orden: "asc" }, { nombre: "asc" }],
  });
}

export async function findModuloById(id: string, db: DbClient = prisma) {
  return db.moduloDiagnostico.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
}

// ---------- Criterios ----------

export type CriterioRow = {
  id: string;
  code: string;
  moduloId: string;
  moduloNombre: string;
  nombre: string;
  descripcion: string | null;
  peso: number;
  orden: number;
  activo: boolean;
};

export async function listCriterios(db: DbClient = prisma): Promise<CriterioRow[]> {
  const rows = await db.criterioDiagnostico.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      code: true,
      moduloId: true,
      nombre: true,
      descripcion: true,
      peso: true,
      orden: true,
      activo: true,
      modulo: { select: { nombre: true } },
    },
    orderBy: [{ modulo: { orden: "asc" } }, { orden: "asc" }, { nombre: "asc" }],
  });
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    moduloId: r.moduloId,
    moduloNombre: r.modulo.nombre,
    nombre: r.nombre,
    descripcion: r.descripcion,
    peso: r.peso,
    orden: r.orden,
    activo: r.activo,
  }));
}

/** Módulos activos con sus criterios activos, en orden, para construir el snapshot del borrador. */
export type ModuloConCriterios = {
  code: string;
  nombre: string;
  orden: number;
  criterios: { id: string; code: string; nombre: string; peso: number; orden: number }[];
};

export async function getModulosConCriteriosActivos(db: DbClient = prisma): Promise<ModuloConCriterios[]> {
  const modulos = await db.moduloDiagnostico.findMany({
    where: { activo: true, deletedAt: null },
    select: {
      code: true,
      nombre: true,
      orden: true,
      criterios: {
        where: { activo: true, deletedAt: null },
        select: { id: true, code: true, nombre: true, peso: true, orden: true },
        orderBy: [{ orden: "asc" }, { nombre: "asc" }],
      },
    },
    orderBy: [{ orden: "asc" }, { nombre: "asc" }],
  });
  return modulos.map((m) => ({
    code: m.code,
    nombre: m.nombre,
    orden: m.orden,
    criterios: m.criterios,
  }));
}

// ---------- Rangos de salud ----------

export type RangoRow = {
  id: string;
  code: string;
  nombre: string;
  min: number;
  max: number;
  orden: number;
  activo: boolean;
};

export async function listRangos(db: DbClient = prisma): Promise<RangoRow[]> {
  const rows = await db.rangoSalud.findMany({
    where: { deletedAt: null },
    select: { id: true, code: true, nombre: true, minPorcentaje: true, maxPorcentaje: true, orden: true, activo: true },
    orderBy: [{ orden: "asc" }, { minPorcentaje: "asc" }],
  });
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    nombre: r.nombre,
    min: Number(r.minPorcentaje),
    max: Number(r.maxPorcentaje),
    orden: r.orden,
    activo: r.activo,
  }));
}

export async function getRangosActivos(db: DbClient = prisma): Promise<RangoItem[]> {
  const rows = await db.rangoSalud.findMany({
    where: { activo: true, deletedAt: null },
    select: { code: true, nombre: true, minPorcentaje: true, maxPorcentaje: true, orden: true },
    orderBy: [{ orden: "asc" }],
  });
  return rows.map((r) => ({
    code: r.code,
    nombre: r.nombre,
    min: Number(r.minPorcentaje),
    max: Number(r.maxPorcentaje),
    orden: r.orden,
  }));
}
