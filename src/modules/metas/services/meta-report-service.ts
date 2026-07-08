import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import { requirePermission, requireUser } from "@/lib/permissions";
import { hasPermission, type CurrentUser } from "@/lib/rbac";
import { resolverRestriccionAsesor } from "@/modules/asesores/isolation";
import { findAsesorById } from "@/modules/asesores/repositories/asesor-repository";
import { listMetas } from "@/modules/metas/repositories/meta-repository";
import { resolverMetrica } from "@/modules/metas/metrica-registry";
import { evaluarMeta } from "@/modules/metas/calculo";
import { esFinDeSemana, rangoDia, rangoPeriodo } from "@/modules/metas/periodo";
import type { MetaConfig, MetaFilaReporte, MetaPeriodicidad, MetaResumen } from "@/modules/metas/types";

const ROL_OBJETIVO = "ASESOR";

/** ¿La meta aplica al alcance objetivo (asesor)? GLOBAL aplica siempre; ROL si coincide. */
function metaAplica(meta: MetaConfig): boolean {
  if (meta.alcance === "GLOBAL") return true;
  if (meta.alcance === "ROL") return meta.rolCode === ROL_OBJETIVO || meta.rolCode === null;
  return true;
}

export type ComputeCtx = {
  db: PrismaClient;
  periodicidad: MetaPeriodicidad;
  fecha: Date;
  userId: string | null; // null = global (sin atribución por autor)
  colegioIds?: string[] | null;
  ahora: Date;
};

/**
 * Calcula las filas del reporte para un alcance dado. Función núcleo (parametrizada
 * por cliente) reutilizable por el reporte en vivo, el cierre y las pruebas.
 */
export async function computeFilasCore(ctx: ComputeCtx, metas?: MetaConfig[]): Promise<MetaFilaReporte[]> {
  const lista = (metas ?? (await listMetas(ctx.db, { soloActivas: true, periodicidad: ctx.periodicidad }))).filter(metaAplica);
  const rango = rangoPeriodo(ctx.periodicidad, ctx.fecha);
  const periodoCerrado = rango.fin.getTime() <= ctx.ahora.getTime();
  const noAplicaCalendario = ctx.periodicidad === "DIARIA" && esFinDeSemana(ctx.fecha); // §10 (default lun–vie)

  const filas: MetaFilaReporte[] = [];
  for (const meta of lista) {
    const def = resolverMetrica(meta.metricaCode);
    const disponible = def?.disponible ?? false;
    const alcanzado = def && disponible ? await def.resolver({ db: ctx.db, rango, userId: ctx.userId, colegioIds: ctx.colegioIds }) : null;
    const evalr = evaluarMeta({
      tipo: meta.tipoMedicion,
      alcanzado,
      min: meta.valorMinimo,
      objetivo: meta.valorObjetivo,
      max: meta.valorMaximo,
      periodoCerrado,
      noAplica: noAplicaCalendario,
    });
    filas.push({
      code: meta.code,
      nombre: meta.nombre,
      periodicidad: meta.periodicidad,
      tipoMedicion: meta.tipoMedicion,
      unidad: meta.unidad,
      valorMinimo: meta.valorMinimo,
      valorObjetivo: meta.valorObjetivo,
      valorMaximo: meta.valorMaximo,
      resultado: alcanzado,
      porcentaje: evalr.porcentaje,
      diferencia: evalr.diferencia,
      estado: evalr.estado,
      metricaCode: meta.metricaCode,
      disponible,
      periodoInicio: rango.inicio,
      periodoFin: rango.fin,
    });
  }
  return filas;
}

export function resumirFilas(filas: MetaFilaReporte[]): MetaResumen {
  const conPct = filas.filter((f) => f.porcentaje !== null);
  const promedio = conPct.length ? Math.round((conPct.reduce((a, f) => a + (f.porcentaje ?? 0), 0) / conPct.length) * 100) / 100 : null;
  return {
    cumplidas: filas.filter((f) => f.estado === "CUMPLIDA").length,
    enProgreso: filas.filter((f) => f.estado === "EN_PROGRESO").length,
    enRiesgo: filas.filter((f) => f.estado === "EN_RIESGO").length,
    noCumplidas: filas.filter((f) => f.estado === "NO_CUMPLIDA").length,
    sinDatos: filas.filter((f) => f.estado === "SIN_DATOS").length,
    noAplica: filas.filter((f) => f.estado === "NO_APLICA").length,
    cumplimientoPromedio: promedio,
  };
}

export type ReporteMetasFiltros = {
  periodicidad: MetaPeriodicidad;
  fecha: Date;
  asesorProfileId?: string; // jefatura: elegir asesor; vacío = global
};

export type ReporteMetas = {
  alcanceGlobal: boolean;
  asesorNombre: string | null;
  filas: MetaFilaReporte[];
  resumen: MetaResumen;
};

/**
 * Reporte de metas con autorización y aislamiento en servidor:
 *  - ASESOR (sin metas.ver_global): solo SUS resultados (atribución por su userId).
 *  - Jefatura (metas.ver_global): global, o un asesor concreto si se filtra.
 */
export async function getReporteMetas(filtros: ReporteMetasFiltros): Promise<ReporteMetas> {
  const actor = await requirePermission("metas.ver");
  const restriccion = await resolverRestriccionAsesor(actor);

  let userId: string | null;
  let asesorNombre: string | null = null;
  let alcanceGlobal: boolean;

  if (restriccion === "none") {
    // Asesor sin perfil activo: no ve datos atribuibles.
    return { alcanceGlobal: false, asesorNombre: actor.name, filas: [], resumen: resumirFilas([]) };
  }
  if (restriccion) {
    // Asesor: solo su propia actividad.
    userId = actor.id;
    asesorNombre = actor.name;
    alcanceGlobal = false;
  } else if (hasPermission(actor, "metas.ver_global")) {
    if (filtros.asesorProfileId) {
      const asesor = await findAsesorById(filtros.asesorProfileId);
      userId = asesor?.userId ?? "__none__";
      asesorNombre = asesor?.name ?? null;
      alcanceGlobal = false;
    } else {
      userId = null; // global agregado
      alcanceGlobal = true;
    }
  } else {
    // Tiene metas.ver pero no global ni es asesor: solo su propia actividad.
    userId = actor.id;
    asesorNombre = actor.name;
    alcanceGlobal = false;
  }

  const filas = await computeFilasCore({ db: prisma, periodicidad: filtros.periodicidad, fecha: filtros.fecha, userId, ahora: new Date() });
  return { alcanceGlobal, asesorNombre, filas, resumen: resumirFilas(filas) };
}

/**
 * Conteo VIVO (en tiempo real, hoy en America/Lima) de una meta diaria oficial para el
 * usuario autenticado. No usa snapshots: se recalcula con el resolver. Útil para mostrar
 * el contador actualizado en el mensaje de éxito tras crear una reunión o finalizar una
 * revisión, sin esperar a recargar la página.
 */
export async function getConteoMetaOficialHoy(code: string): Promise<{ resultado: number; objetivo: number | null }> {
  const actor = await requireUser();
  const meta = await prisma.meta.findFirst({ where: { code, activa: true }, select: { metricaCode: true, valorObjetivo: true } });
  if (!meta) return { resultado: 0, objetivo: null };
  const def = resolverMetrica(meta.metricaCode);
  const resultado = def?.disponible ? (await def.resolver({ db: prisma, rango: rangoDia(new Date()), userId: actor.id, colegioIds: null })) ?? 0 : 0;
  return { resultado, objetivo: meta.valorObjetivo != null ? Number(meta.valorObjetivo) : null };
}

export async function getOpcionesAsesores(actor: CurrentUser): Promise<{ id: string; nombre: string }[]> {
  if (!hasPermission(actor, "metas.ver_global")) return [];
  const asesores = await prisma.asesorProfile.findMany({
    where: { deletedAt: null, user: { isActive: true, deletedAt: null } },
    select: { id: true, user: { select: { name: true } } },
    orderBy: { user: { name: "asc" } },
  });
  return asesores.map((a) => ({ id: a.id, nombre: a.user.name }));
}
