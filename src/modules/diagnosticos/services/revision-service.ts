import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { hasPermission, type CurrentUser } from "@/lib/rbac";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { resolverRestriccionAsesor } from "@/modules/asesores/isolation";
import { rangoDia } from "@/modules/metas/periodo";
import { revisionesColegios } from "@/modules/metas/repositories/metrica-repository";
import * as repo from "@/modules/diagnosticos/repositories/diagnostico-repository";
import * as revRepo from "@/modules/diagnosticos/repositories/revision-repository";
import type { RevisionColegioItem } from "@/modules/diagnosticos/repositories/revision-repository";
import { finalizarEnTx, obtenerRangosValidados } from "@/modules/diagnosticos/services/diagnostico-service";

export type { RevisionColegioItem };

const TX_OPTS = { timeout: 10_000, maxWait: 5_000 } as const;

const OBJETIVO_REUNIONES_DEFAULT = 4;
const OBJETIVO_REVISIONES_DEFAULT = 15;

/**
 * Resultado del registro de una revisión:
 *  - REQUIERE_CONFIRMACION_SIN_CAMBIOS: no hubo cambios; falta la confirmación explícita.
 *  - SIN_CAMBIOS: se registró la revisión sin cambios (no se creó copia del diagnóstico).
 *  - CON_CAMBIOS: se finalizó el nuevo diagnóstico y se registró la revisión.
 */
export type ResultadoRegistroRevision =
  | { tipo: "REQUIERE_CONFIRMACION_SIN_CAMBIOS"; colegioId: string; cantidadCriteriosRevisados: number }
  | { tipo: "SIN_CAMBIOS"; revisionId: string; colegioId: string }
  | { tipo: "CON_CAMBIOS"; revisionId: string; colegioId: string; diagnosticoId: string; planId: string | null };

// ===================== Núcleo transaccional =====================

/**
 * Registra una revisión de colegio a partir de su borrador. Una revisión SOLO se
 * crea con la acción explícita "Finalizar revisión": nunca por abrir el diagnóstico,
 * guardar borrador, visitar la ficha ni por reuniones. El estado del borrador (cerrojo
 * condicional) y la finalización condicional garantizan idempotencia ante doble clic.
 */
export async function registrarRevisionCore(
  client: PrismaClient,
  input: { id: string; asesorUserId: string; confirmarSinCambios: boolean },
): Promise<ResultadoRegistroRevision> {
  const diag = await repo.getForFinalize(input.id, client);
  if (!diag) throw new NotFoundError("El diagnóstico no existe.");
  if (diag.estado !== "BORRADOR") throw new ConflictError("Esta revisión ya fue registrada.");
  const sinResponder = diag.detalles.filter((d) => d.calificacionCode === null);
  if (sinResponder.length > 0) {
    throw new ValidationError(`Faltan ${sinResponder.length} criterio(s) por revisar antes de finalizar la revisión.`);
  }

  // Base = último diagnóstico finalizado registrado al crear el borrador.
  const base = diag.diagnosticoAnteriorId ? await revRepo.findBaseParaRevision(diag.diagnosticoAnteriorId, client) : null;
  const baseMap = new Map((base?.detalles ?? []).map((d) => [d.criterioCode, d.calificacionCode]));

  const cantidadCriteriosRevisados = diag.detalles.length;
  let cantidadCambios = 0;
  for (const d of diag.detalles) {
    const existeBase = baseMap.has(d.criterioCode);
    const prev = existeBase ? baseMap.get(d.criterioCode) ?? null : null;
    if (!existeBase || prev === null) { cantidadCambios++; continue; } // criterio nuevo
    if (d.calificacionCode !== prev) cantidadCambios++;
  }

  // SIN CAMBIOS: requiere confirmación; NO finaliza ni crea copia del diagnóstico.
  if (cantidadCambios === 0) {
    if (!input.confirmarSinCambios) {
      return { tipo: "REQUIERE_CONFIRMACION_SIN_CAMBIOS", colegioId: diag.colegioId, cantidadCriteriosRevisados };
    }
    const porcentajeObservado = base?.porcentaje != null ? Number(base.porcentaje) : null;
    return client.$transaction(async (tx) => {
      // Cerrojo de idempotencia: descartar el borrador solo si sigue activo.
      const descartados = await revRepo.descartarBorradorCondicional(tx, input.id);
      if (descartados === 0) throw new ConflictError("Esta revisión ya fue registrada.");
      const rev = await revRepo.crearRevision(tx, {
        colegioId: diag.colegioId,
        asesorUserId: input.asesorUserId,
        diagnosticoBaseId: base?.id ?? null,
        diagnosticoNuevoId: null,
        resultado: "SIN_CAMBIOS",
        cantidadCriteriosRevisados,
        cantidadCambios: 0,
        porcentajeObservado,
        nivelObservadoCode: base?.nivelCode ?? null,
        nivelObservadoNombre: base?.nivelNombre ?? null,
        observacion: null,
        revisadaAt: new Date(),
      });
      await recordAudit(tx, {
        actorUserId: input.asesorUserId,
        action: "INSERT",
        entity: "RevisionColegio",
        entityId: rev.id,
        after: { colegioId: diag.colegioId, resultado: "SIN_CAMBIOS", criterios: cantidadCriteriosRevisados, borradorDescartado: input.id },
      });
      return { tipo: "SIN_CAMBIOS", revisionId: rev.id, colegioId: diag.colegioId } as const;
    }, TX_OPTS);
  }

  // CON CAMBIOS: finaliza el nuevo diagnóstico y registra la revisión en una sola transacción.
  const rangos = await obtenerRangosValidados(client);
  return client.$transaction(async (tx) => {
    const fin = await finalizarEnTx(tx, { id: input.id, finalizadoPorUserId: input.asesorUserId }, rangos);
    const rev = await revRepo.crearRevision(tx, {
      colegioId: fin.colegioId,
      asesorUserId: input.asesorUserId,
      diagnosticoBaseId: base?.id ?? null,
      diagnosticoNuevoId: input.id,
      resultado: "CON_CAMBIOS",
      cantidadCriteriosRevisados,
      cantidadCambios,
      porcentajeObservado: fin.porcentaje,
      nivelObservadoCode: fin.nivelCode,
      nivelObservadoNombre: fin.nivelNombre,
      observacion: null,
      revisadaAt: new Date(),
    });
    await recordAudit(tx, {
      actorUserId: input.asesorUserId,
      action: "INSERT",
      entity: "RevisionColegio",
      entityId: rev.id,
      after: { colegioId: fin.colegioId, resultado: "CON_CAMBIOS", cambios: cantidadCambios, diagnosticoNuevoId: input.id },
    });
    return { tipo: "CON_CAMBIOS", revisionId: rev.id, colegioId: fin.colegioId, diagnosticoId: input.id, planId: fin.planId } as const;
  }, TX_OPTS);
}

// ===================== Wrappers públicos =====================

async function resolverRestriccion(actor: CurrentUser): Promise<string | undefined> {
  const restriccion = await resolverRestriccionAsesor(actor);
  if (restriccion === "none") throw new NotFoundError("El recurso no existe.");
  return restriccion;
}

/** Resultado del registro de revisión enriquecido con el contador VIVO del día. */
export type RegistroRevisionPublico =
  | { tipo: "REQUIERE_CONFIRMACION_SIN_CAMBIOS"; colegioId: string }
  | { tipo: "SIN_CAMBIOS" | "CON_CAMBIOS"; colegioId: string; diagnosticoId?: string; colegiosRevisadosHoy: number; objetivo: number | null; yaContabilizadoAntes: boolean };

export async function registrarRevision(id: string, opts: { confirmarSinCambios: boolean }): Promise<RegistroRevisionPublico> {
  const actor = await requirePermission("diagnosticos.finalizar");
  const restrictToAsesorProfileId = await resolverRestriccion(actor);
  const accesible = await repo.getById(id, prisma, { restrictToAsesorProfileId });
  if (!accesible) throw new NotFoundError("El diagnóstico no existe.");
  const r = await registrarRevisionCore(prisma, { id, asesorUserId: actor.id, confirmarSinCambios: opts.confirmarSinCambios });
  if (r.tipo === "REQUIERE_CONFIRMACION_SIN_CAMBIOS") return { tipo: r.tipo, colegioId: r.colegioId };

  // Contador VIVO del día (recalculado tras crear la revisión en la transacción).
  const rango = rangoDia(new Date());
  const [colegiosRevisadosHoy, revisionesEsteColegio, meta] = await Promise.all([
    revisionesColegios({ db: prisma, rango, userId: actor.id }),
    revRepo.contarRevisionesColegioEnRango(r.colegioId, actor.id, rango),
    prisma.meta.findFirst({ where: { code: "REVISIONES_COLEGIOS_DIARIO" }, select: { valorObjetivo: true } }),
  ]);
  return {
    tipo: r.tipo,
    colegioId: r.colegioId,
    diagnosticoId: r.tipo === "CON_CAMBIOS" ? r.diagnosticoId : undefined,
    colegiosRevisadosHoy,
    objetivo: meta?.valorObjetivo != null ? Number(meta.valorObjetivo) : null,
    yaContabilizadoAntes: revisionesEsteColegio > 1,
  };
}

/** Historial de revisiones de un colegio (respeta aislamiento de asesor). */
export async function getRevisionesColegio(colegioId: string): Promise<RevisionColegioItem[]> {
  const actor = await requirePermission("diagnosticos.ver");
  const restrictToAsesorProfileId = await resolverRestriccion(actor);
  const colegio = await repo.findColegioAccesible(colegioId, prisma, { restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("El colegio no existe.");
  return revRepo.listRevisionesColegio(colegioId, prisma);
}

/** ¿El asesor autenticado ya contabilizó este colegio en la meta de hoy? (Lima) */
export async function yaRevisadoHoy(colegioId: string): Promise<boolean> {
  const actor = await requirePermission("diagnosticos.ver");
  return revRepo.existeRevisionEnRango(colegioId, actor.id, rangoDia(new Date()), prisma);
}

// ===================== Jefatura: revisiones por asesor (día) =====================

export type RevisionAsesorDia = {
  asesorProfileId: string;
  nombre: string;
  reunionesAgendadas: number;
  colegiosRevisados: number;
  sinCambios: number;
  conCambios: number;
  cumpleReuniones: boolean;
  cumpleRevisiones: boolean;
};

export type ResumenRevisionesEquipo = {
  objetivoReuniones: number;
  objetivoRevisiones: number;
  filas: RevisionAsesorDia[];
};

/**
 * Resumen por asesor y día (jefatura): reuniones agendadas, colegios distintos
 * revisados, revisiones sin/con cambios y cumplimiento frente a los objetivos
 * oficiales (4 y 15). Solo para `metas.ver_global`; vacío para el resto.
 */
export async function getRevisionesEquipoDia(fecha: Date): Promise<ResumenRevisionesEquipo> {
  const actor = await requirePermission("metas.ver");
  if (!hasPermission(actor, "metas.ver_global")) {
    return { objetivoReuniones: OBJETIVO_REUNIONES_DEFAULT, objetivoRevisiones: OBJETIVO_REVISIONES_DEFAULT, filas: [] };
  }
  const rango = rangoDia(fecha);
  const asesores = await prisma.asesorProfile.findMany({
    where: { deletedAt: null, user: { isActive: true, deletedAt: null } },
    select: { id: true, userId: true, user: { select: { name: true } } },
    orderBy: { user: { name: "asc" } },
  });
  const userIds = asesores.map((a) => a.userId);
  const [revisiones, reuniones, metas] = await Promise.all([
    prisma.revisionColegio.findMany({
      where: { asesorUserId: { in: userIds }, revisadaAt: { gte: rango.inicio, lt: rango.fin } },
      select: { asesorUserId: true, colegioId: true, resultado: true },
    }),
    prisma.reunion.groupBy({
      by: ["responsableUserId"],
      where: { deletedAt: null, responsableUserId: { in: userIds }, fecha: { gte: rango.inicio, lt: rango.fin }, estado: { in: ["PROGRAMADA", "CONFIRMADA", "REALIZADA", "REPROGRAMADA"] } },
      _count: { _all: true },
    }),
    prisma.meta.findMany({ where: { code: { in: ["REUNIONES_AGENDADAS", "REVISIONES_COLEGIOS_DIARIO"] } }, select: { code: true, valorObjetivo: true } }),
  ]);
  const objetivoReuniones = Number(metas.find((m) => m.code === "REUNIONES_AGENDADAS")?.valorObjetivo ?? OBJETIVO_REUNIONES_DEFAULT);
  const objetivoRevisiones = Number(metas.find((m) => m.code === "REVISIONES_COLEGIOS_DIARIO")?.valorObjetivo ?? OBJETIVO_REVISIONES_DEFAULT);

  const reunionesPorUser = new Map<string, number>();
  for (const r of reuniones) if (r.responsableUserId) reunionesPorUser.set(r.responsableUserId, r._count._all);

  const porAsesor = new Map<string, { colegios: Set<string>; sin: number; con: number }>();
  for (const r of revisiones) {
    const e = porAsesor.get(r.asesorUserId) ?? { colegios: new Set<string>(), sin: 0, con: 0 };
    e.colegios.add(r.colegioId);
    if (r.resultado === "SIN_CAMBIOS") e.sin++;
    else e.con++;
    porAsesor.set(r.asesorUserId, e);
  }

  const filas: RevisionAsesorDia[] = asesores.map((a) => {
    const e = porAsesor.get(a.userId);
    const colegiosRevisados = e?.colegios.size ?? 0;
    const reunionesAgendadas = reunionesPorUser.get(a.userId) ?? 0;
    return {
      asesorProfileId: a.id,
      nombre: a.user.name,
      reunionesAgendadas,
      colegiosRevisados,
      sinCambios: e?.sin ?? 0,
      conCambios: e?.con ?? 0,
      cumpleReuniones: reunionesAgendadas >= objetivoReuniones,
      cumpleRevisiones: colegiosRevisados >= objetivoRevisiones,
    };
  });
  return { objetivoReuniones, objetivoRevisiones, filas };
}
