import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";
import type { ResultadoRevision } from "@/generated/prisma/client";

/**
 * Acceso a datos de `RevisionColegio`: la fuente EXPLÍCITA de la meta diaria de
 * revisiones. Historial inmutable; nunca se infiere de reuniones ni borradores.
 */

/** Base (diagnóstico finalizado) que sirve de referencia para detectar cambios. */
export async function findBaseParaRevision(diagnosticoId: string, db: DbClient = prisma) {
  return db.diagnostico.findFirst({
    where: { id: diagnosticoId, deletedAt: null },
    select: {
      id: true,
      porcentaje: true,
      nivelCode: true,
      nivelNombre: true,
      detalles: { select: { criterioCode: true, calificacionCode: true } },
    },
  });
}

/**
 * Soft-delete CONDICIONAL del borrador (solo si sigue en BORRADOR y sin borrar).
 * Devuelve el número de filas afectadas (0 = otra operación ya lo procesó). Sirve
 * de cerrojo de idempotencia para la revisión SIN_CAMBIOS (evita doble clic).
 */
export async function descartarBorradorCondicional(db: DbClient, id: string): Promise<number> {
  const r = await db.diagnostico.updateMany({
    where: { id, estado: "BORRADOR", deletedAt: null },
    data: { deletedAt: new Date() },
  });
  return r.count;
}

export type CrearRevisionData = {
  colegioId: string;
  asesorUserId: string;
  diagnosticoBaseId: string | null;
  diagnosticoNuevoId: string | null;
  resultado: ResultadoRevision;
  cantidadCriteriosRevisados: number;
  cantidadCambios: number;
  porcentajeObservado: number | null;
  nivelObservadoCode: string | null;
  nivelObservadoNombre: string | null;
  observacion: string | null;
  revisadaAt: Date;
};

export async function crearRevision(db: DbClient, data: CrearRevisionData): Promise<{ id: string }> {
  return db.revisionColegio.create({ data, select: { id: true } });
}

export type RevisionColegioItem = {
  id: string;
  resultado: ResultadoRevision;
  cantidadCriteriosRevisados: number;
  cantidadCambios: number;
  porcentajeObservado: number | null;
  nivelObservadoCode: string | null;
  nivelObservadoNombre: string | null;
  diagnosticoBaseId: string | null;
  diagnosticoNuevoId: string | null;
  revisadaAt: Date;
  asesorNombre: string | null;
};

/** Revisiones de un colegio (más recientes primero) con el nombre del asesor. */
export async function listRevisionesColegio(colegioId: string, db: DbClient = prisma, take = 50): Promise<RevisionColegioItem[]> {
  const rows = await db.revisionColegio.findMany({
    where: { colegioId },
    orderBy: { revisadaAt: "desc" },
    take,
    select: {
      id: true,
      resultado: true,
      cantidadCriteriosRevisados: true,
      cantidadCambios: true,
      porcentajeObservado: true,
      nivelObservadoCode: true,
      nivelObservadoNombre: true,
      diagnosticoBaseId: true,
      diagnosticoNuevoId: true,
      revisadaAt: true,
      asesor: { select: { name: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    resultado: r.resultado,
    cantidadCriteriosRevisados: r.cantidadCriteriosRevisados,
    cantidadCambios: r.cantidadCambios,
    porcentajeObservado: r.porcentajeObservado !== null ? Number(r.porcentajeObservado) : null,
    nivelObservadoCode: r.nivelObservadoCode,
    nivelObservadoNombre: r.nivelObservadoNombre,
    diagnosticoBaseId: r.diagnosticoBaseId,
    diagnosticoNuevoId: r.diagnosticoNuevoId,
    revisadaAt: r.revisadaAt,
    asesorNombre: r.asesor?.name ?? null,
  }));
}

/** ¿El asesor ya registró una revisión de ESTE colegio dentro del rango (día Lima)? */
export async function existeRevisionEnRango(
  colegioId: string,
  asesorUserId: string,
  rango: { inicio: Date; fin: Date },
  db: DbClient = prisma,
): Promise<boolean> {
  const row = await db.revisionColegio.findFirst({
    where: { colegioId, asesorUserId, revisadaAt: { gte: rango.inicio, lt: rango.fin } },
    select: { id: true },
  });
  return Boolean(row);
}

/** Nº de revisiones de un colegio por un asesor dentro del rango (día Lima). */
export async function contarRevisionesColegioEnRango(
  colegioId: string,
  asesorUserId: string,
  rango: { inicio: Date; fin: Date },
  db: DbClient = prisma,
): Promise<number> {
  return db.revisionColegio.count({
    where: { colegioId, asesorUserId, revisadaAt: { gte: rango.inicio, lt: rango.fin } },
  });
}
