import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import type { DbClient } from "@/lib/db";
import type { EscalaItem, RangoItem } from "@/modules/diagnosticos/calculo";
import type { DiagnosticoDetail, DiagnosticoListItem } from "@/modules/diagnosticos/types";

type Restrict = { restrictToAsesorProfileId?: string };

function colegioIsolationWhere(opts?: Restrict) {
  return opts?.restrictToAsesorProfileId
    ? {
        colegio: {
          asignaciones: { some: { asesorProfileId: opts.restrictToAsesorProfileId, activo: true, deletedAt: null } },
        },
      }
    : {};
}

/** Comprueba que el colegio existe y, si el actor es asesor, que le esté asignado. */
export async function findColegioAccesible(
  colegioId: string,
  db: DbClient = prisma,
  opts?: Restrict,
): Promise<{ id: string; nombre: string } | null> {
  return db.colegio.findFirst({
    where: {
      id: colegioId,
      deletedAt: null,
      ...(opts?.restrictToAsesorProfileId
        ? { asignaciones: { some: { asesorProfileId: opts.restrictToAsesorProfileId, activo: true, deletedAt: null } } }
        : {}),
    },
    select: { id: true, nombre: true },
  });
}

export async function findExistingDraft(colegioId: string, db: DbClient = prisma): Promise<{ id: string } | null> {
  return db.diagnostico.findFirst({
    where: { colegioId, estado: "BORRADOR", deletedAt: null },
    select: { id: true },
  });
}

/** Id del borrador activo del colegio (o null), respetando el aislamiento de asesor. */
export async function findActiveDraftId(colegioId: string, db: DbClient = prisma, opts?: Restrict): Promise<string | null> {
  const d = await db.diagnostico.findFirst({
    where: { colegioId, estado: "BORRADOR", deletedAt: null, ...colegioIsolationWhere(opts) },
    select: { id: true },
  });
  return d?.id ?? null;
}

/** Resumen del último diagnóstico FINALIZADO (para la pantalla de entrada del colegio). */
export async function findUltimoFinalizadoResumen(colegioId: string, db: DbClient = prisma) {
  return db.diagnostico.findFirst({
    where: { colegioId, estado: "FINALIZADO", deletedAt: null },
    orderBy: { finalizadoAt: "desc" },
    select: { id: true, finalizadoAt: true, porcentaje: true, nivelCode: true, nivelNombre: true },
  });
}

/**
 * Diagnósticos FINALIZADOS del colegio (orden ascendente) con detalles y escala,
 * para construir el historial y comparar cada revisión con la anterior. Sin filtro
 * de fecha: el rango se aplica al resultado para no romper el encadenado de comparación.
 */
export async function listFinalizadosParaHistorial(colegioId: string, db: DbClient = prisma) {
  return db.diagnostico.findMany({
    where: { colegioId, estado: "FINALIZADO", deletedAt: null },
    orderBy: { finalizadoAt: "asc" },
    select: {
      id: true,
      finalizadoAt: true,
      porcentaje: true,
      nivelCode: true,
      nivelNombre: true,
      finalizadoPorUserId: true,
      diagnosticoAnteriorId: true,
      escalaSnapshot: true,
      detalles: {
        select: { criterioCode: true, criterioNombre: true, moduloCode: true, moduloNombre: true, calificacionCode: true },
        orderBy: { orden: "asc" },
      },
    },
  });
}

export type CreateDraftData = {
  colegioId: string;
  creadoPorUserId: string | null;
  escalaSnapshot: EscalaItem[];
  valorMaximoEscala: number;
  diagnosticoAnteriorId?: string | null;
  detalles: Array<{
    criterioId: string;
    moduloCode: string;
    moduloNombre: string;
    criterioCode: string;
    criterioNombre: string;
    orden: number;
    pesoCriterio: number;
    /** Precarga desde el diagnóstico base / vigente. null = SIN_EVALUAR (criterio nuevo). */
    calificacionCode?: string | null;
  }>;
};

/** Último diagnóstico FINALIZADO del colegio (base para precargar el siguiente). */
export async function findUltimoFinalizado(colegioId: string, db: DbClient = prisma) {
  return db.diagnostico.findFirst({
    where: { colegioId, estado: "FINALIZADO", deletedAt: null },
    orderBy: { finalizadoAt: "desc" },
    select: {
      id: true, finalizadoAt: true, porcentaje: true, nivelCode: true, nivelNombre: true,
      detalles: { select: { criterioCode: true, calificacionCode: true } },
    },
  });
}

export async function createDraft(db: DbClient, data: CreateDraftData): Promise<{ id: string }> {
  return db.diagnostico.create({
    data: {
      colegioId: data.colegioId,
      creadoPorUserId: data.creadoPorUserId,
      escalaSnapshot: data.escalaSnapshot as unknown as Prisma.InputJsonValue,
      valorMaximoEscala: data.valorMaximoEscala,
      diagnosticoAnteriorId: data.diagnosticoAnteriorId ?? null,
      detalles: {
        create: data.detalles.map((d) => ({
          criterioId: d.criterioId,
          moduloCode: d.moduloCode,
          moduloNombre: d.moduloNombre,
          criterioCode: d.criterioCode,
          criterioNombre: d.criterioNombre,
          orden: d.orden,
          pesoCriterio: d.pesoCriterio,
          calificacionCode: d.calificacionCode ?? null,
        })),
      },
    },
    select: { id: true },
  });
}

/** Diagnóstico con detalles (para edición/detalle), aplicando aislamiento de asesor. */
export async function getById(
  id: string,
  db: DbClient = prisma,
  opts?: Restrict,
): Promise<DiagnosticoDetail | null> {
  const d = await db.diagnostico.findFirst({
    where: { id, deletedAt: null, ...colegioIsolationWhere(opts) },
    select: {
      id: true,
      colegioId: true,
      estado: true,
      escalaSnapshot: true,
      rangosSnapshot: true,
      puntajeObtenido: true,
      puntajeMaximo: true,
      porcentaje: true,
      nivelCode: true,
      nivelNombre: true,
      observaciones: true,
      createdAt: true,
      finalizadoAt: true,
      colegio: { select: { nombre: true } },
      detalles: {
        select: {
          id: true,
          moduloCode: true,
          moduloNombre: true,
          criterioCode: true,
          criterioNombre: true,
          orden: true,
          pesoCriterio: true,
          calificacionCode: true,
          calificacionEtiqueta: true,
          valorCalificacion: true,
          aporte: true,
        },
        orderBy: { orden: "asc" },
      },
    },
  });
  if (!d) return null;

  const total = d.detalles.length;
  const respondidos = d.detalles.filter((x) => x.calificacionCode !== null).length;
  const resultado =
    d.estado === "FINALIZADO"
      ? {
          puntajeObtenido: d.puntajeObtenido ?? 0,
          puntajeMaximo: d.puntajeMaximo ?? 0,
          porcentaje: d.porcentaje !== null ? Number(d.porcentaje) : 0,
          nivelCode: d.nivelCode,
          nivelNombre: d.nivelNombre,
        }
      : null;

  return {
    id: d.id,
    colegioId: d.colegioId,
    colegioNombre: d.colegio.nombre,
    estado: d.estado,
    escala: (d.escalaSnapshot as unknown as EscalaItem[]) ?? [],
    detalles: d.detalles,
    resultado,
    rangosSnapshot: (d.rangosSnapshot as unknown as RangoItem[] | null) ?? null,
    observaciones: d.observaciones,
    createdAt: d.createdAt,
    finalizadoAt: d.finalizadoAt,
    respondidos,
    total,
  };
}

export async function listByColegio(colegioId: string, db: DbClient = prisma): Promise<DiagnosticoListItem[]> {
  const rows = await db.diagnostico.findMany({
    where: { colegioId, deletedAt: null },
    select: {
      id: true,
      estado: true,
      porcentaje: true,
      nivelCode: true,
      nivelNombre: true,
      createdAt: true,
      finalizadoAt: true,
    },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((r) => ({
    id: r.id,
    estado: r.estado,
    porcentaje: r.porcentaje !== null ? Number(r.porcentaje) : null,
    nivelCode: r.nivelCode,
    nivelNombre: r.nivelNombre,
    createdAt: r.createdAt,
    finalizadoAt: r.finalizadoAt,
  }));
}

/** Estado y respuestas crudas para validar/finalizar dentro de una transacción. */
export async function getForFinalize(id: string, db: DbClient) {
  return db.diagnostico.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      colegioId: true,
      estado: true,
      escalaSnapshot: true,
      valorMaximoEscala: true,
      diagnosticoAnteriorId: true,
      detalles: { select: { id: true, criterioCode: true, pesoCriterio: true, calificacionCode: true } },
    },
  });
}

export async function setRespuesta(
  db: DbClient,
  diagnosticoId: string,
  criterioCode: string,
  calificacionCode: string,
): Promise<number> {
  const r = await db.diagnosticoDetalle.updateMany({
    where: { diagnosticoId, criterioCode },
    data: { calificacionCode },
  });
  return r.count;
}

export type FinalizeResult = {
  finalizadoPorUserId: string | null;
  puntajeObtenido: number;
  puntajeMaximo: number;
  porcentaje: number;
  nivelCode: string | null;
  nivelNombre: string | null;
  rangosSnapshot: RangoItem[];
};

/** Actualización condicional: solo pasa de BORRADOR a FINALIZADO si aún está en borrador. */
export async function finalizeConditional(db: DbClient, id: string, result: FinalizeResult): Promise<number> {
  const r = await db.diagnostico.updateMany({
    where: { id, estado: "BORRADOR", deletedAt: null },
    data: {
      estado: "FINALIZADO",
      finalizadoAt: new Date(),
      finalizadoPorUserId: result.finalizadoPorUserId,
      puntajeObtenido: result.puntajeObtenido,
      puntajeMaximo: result.puntajeMaximo,
      porcentaje: result.porcentaje,
      nivelCode: result.nivelCode,
      nivelNombre: result.nivelNombre,
      rangosSnapshot: result.rangosSnapshot as unknown as Prisma.InputJsonValue,
    },
  });
  return r.count;
}

export async function snapshotDetalle(
  db: DbClient,
  detalleId: string,
  data: { calificacionEtiqueta: string; valorCalificacion: number; aporte: number },
): Promise<void> {
  await db.diagnosticoDetalle.update({ where: { id: detalleId }, data });
}
