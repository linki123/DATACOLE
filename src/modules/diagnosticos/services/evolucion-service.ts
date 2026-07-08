import { prisma } from "@/lib/prisma";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { calcularResultado, nivelParaPorcentaje, type RangoItem } from "@/modules/diagnosticos/calculo";
import { evaluarInduccion, resolverNotaCriterio, type CondicionesInduccion, type ReglaEval } from "@/modules/diagnosticos/evolucion";

const TX = { timeout: 20_000, maxWait: 8_000 } as const;
type EscalaItem = { code: string; valor: number };
export type EvalRefs = { actorUserId?: string | null; induccionCode?: string; planInduccionId?: string; reunionId?: string; reporteId?: string };

/** Garantiza el DiagnosticoVigente del colegio (lo siembra desde el último diagnóstico finalizado). */
async function asegurarVigente(tx: Prisma.TransactionClient, colegioId: string): Promise<string | null> {
  const existente = await tx.diagnosticoVigente.findUnique({ where: { colegioId }, select: { id: true } });
  if (existente) return existente.id;
  const diag = await tx.diagnostico.findFirst({
    where: { colegioId, estado: "FINALIZADO", deletedAt: null },
    orderBy: { finalizadoAt: "desc" },
    include: { detalles: true },
  });
  if (!diag) return null; // no hay diagnóstico finalizado: nada que evolucionar
  const vigente = await tx.diagnosticoVigente.create({
    data: {
      colegioId, diagnosticoOrigenId: diag.id, escalaSnapshot: diag.escalaSnapshot as Prisma.InputJsonValue, rangosSnapshot: (diag.rangosSnapshot ?? undefined) as Prisma.InputJsonValue | undefined,
      valorMaximoEscala: diag.valorMaximoEscala, puntajeObtenido: diag.puntajeObtenido, puntajeMaximo: diag.puntajeMaximo, porcentaje: diag.porcentaje, nivelCode: diag.nivelCode, nivelNombre: diag.nivelNombre,
      detalles: {
        create: diag.detalles.map((d) => ({
          criterioCode: d.criterioCode, criterioNombre: d.criterioNombre, moduloCode: d.moduloCode, moduloNombre: d.moduloNombre, pesoCriterio: d.pesoCriterio, orden: d.orden,
          notaInicialCode: d.calificacionCode ?? "C", notaVigenteCode: d.calificacionCode ?? "C", valorVigente: d.valorCalificacion ?? 0, origen: "DIAGNOSTICO", estado: "VIGENTE",
        })),
      },
    },
    select: { id: true },
  });
  return vigente.id;
}

/** Estado real (6 condiciones) de cada PlanInduccion del plan vigente del colegio. */
async function condicionesPorInduccion(tx: Prisma.TransactionClient, colegioId: string): Promise<Map<string, CondicionesInduccion>> {
  const plan = await tx.planRecuperacion.findFirst({ where: { colegioId, deletedAt: null, vigente: true }, select: { id: true } });
  const map = new Map<string, CondicionesInduccion>();
  if (!plan) return map;
  const inducciones = await tx.planInduccion.findMany({
    where: { planId: plan.id, deletedAt: null },
    select: {
      id: true, induccionId: true, progreso: true,
      reuniones: { select: { reunion: { select: { estado: true, deletedAt: true } } } },
      reportes: { where: { deletedAt: null, estado: "CERRADO" }, select: { acuerdosCierre: true, capturaUrl: true, grabacionUrl: true } },
    },
  });
  for (const pi of inducciones) {
    if (!pi.induccionId) continue;
    const progreso = Number(pi.progreso);
    const reunionRealizada = pi.reuniones.some((r) => r.reunion.estado === "REALIZADA" && !r.reunion.deletedAt);
    const reporteCompleto = pi.reportes.length > 0;
    const evidencia = pi.reportes.some((r) => Boolean(r.capturaUrl?.trim() || r.grabacionUrl?.trim()));
    const conformidad = pi.reportes.some((r) => Boolean(r.acuerdosCierre?.trim()));
    map.set(pi.induccionId, { tareaIniciada: progreso > 0, tareaCompleta: progreso >= 100, reunionRealizada, reporteCompleto, evidencia, conformidad });
  }
  return map;
}

/**
 * Evalúa y evoluciona el diagnóstico vigente del colegio (transaccional, idempotente).
 * Criterio por criterio; nunca degrada (marca REVISION_REQUERIDA). No toca el diagnóstico
 * histórico. Recalcula puntaje/porcentaje/nivel.
 */
export async function evaluarColegioCore(client: PrismaClient, colegioId: string, refs: EvalRefs = {}): Promise<{ vigenteId: string | null; cambios: number; revisiones: number }> {
  return client.$transaction(async (tx) => {
    const vigenteId = await asegurarVigente(tx, colegioId);
    if (!vigenteId) return { vigenteId: null, cambios: 0, revisiones: 0 };

    const [vigente, condiciones] = await Promise.all([
      tx.diagnosticoVigente.findUniqueOrThrow({ where: { id: vigenteId }, include: { detalles: true } }),
      condicionesPorInduccion(tx, colegioId),
    ]);
    const escala = (vigente.escalaSnapshot as EscalaItem[]) ?? [];
    const valorPorNota = new Map(escala.map((e) => [e.code, e.valor]));

    // Vínculos+reglas de los criterios presentes en el vigente.
    const criterios = await tx.criterioDiagnostico.findMany({ where: { code: { in: vigente.detalles.map((d) => d.criterioCode) }, deletedAt: null }, select: { id: true, code: true } });
    const idPorCode = new Map(criterios.map((c) => [c.code, c.id]));
    const vinculos = await tx.criterioInduccionVinculo.findMany({
      where: { criterioId: { in: [...idPorCode.values()] }, activo: true, deletedAt: null },
      select: { criterioId: true, induccion: { select: { id: true, code: true } }, reglas: true },
    });
    const vinculosPorCriterio = new Map<string, typeof vinculos>();
    for (const v of vinculos) (vinculosPorCriterio.get(v.criterioId) ?? vinculosPorCriterio.set(v.criterioId, []).get(v.criterioId)!).push(v);

    let cambios = 0;
    let revisiones = 0;
    for (const det of vigente.detalles) {
      const criterioId = idPorCode.get(det.criterioCode);
      const vins = criterioId ? vinculosPorCriterio.get(criterioId) ?? [] : [];
      // Mejor nota ganada entre todas las inducciones vinculadas.
      let ganado: { notaCode: string; valor: number } | null = null;
      for (const v of vins) {
        const cond = condiciones.get(v.induccion.id);
        if (!cond) continue;
        const reglas: ReglaEval[] = v.reglas.map((r) => ({ notaCode: r.notaCode, requiereTareaIniciada: r.requiereTareaIniciada, requiereTareaCompleta: r.requiereTareaCompleta, requiereReunionRealizada: r.requiereReunionRealizada, requiereReporteCompleto: r.requiereReporteCompleto, requiereEvidencia: r.requiereEvidencia, requiereConformidad: r.requiereConformidad }));
        const e = evaluarInduccion(reglas, cond, valorPorNota);
        if (e && (!ganado || e.valor > ganado.valor)) ganado = e;
      }
      const res = resolverNotaCriterio({
        notaInicialCode: det.notaInicialCode, valorInicial: valorPorNota.get(det.notaInicialCode) ?? 0,
        notaVigenteCode: det.notaVigenteCode, valorVigente: det.valorVigente, origenActual: det.origen, estadoActual: det.estado, ganado,
      });
      if (res.estado === "REVISION_REQUERIDA") revisiones++;
      if (!res.cambia) continue;
      cambios++;
      await tx.diagnosticoVigenteDetalle.update({ where: { id: det.id }, data: { notaVigenteCode: res.notaCode, valorVigente: res.valor, origen: res.origen, estado: res.estado, ultimaActualizacion: new Date() } });
      await tx.diagnosticoEvolucionLog.create({
        data: { vigenteId, criterioCode: det.criterioCode, notaAnterior: det.notaVigenteCode, notaNueva: res.notaCode, motivo: res.motivo ?? "Re-evaluación", induccionCode: refs.induccionCode ?? null, planInduccionId: refs.planInduccionId ?? null, reunionId: refs.reunionId ?? null, reporteId: refs.reporteId ?? null, disparadoPorUserId: refs.actorUserId ?? null, origenAutomatico: true },
      });
    }

    if (cambios > 0) {
      const detalles = await tx.diagnosticoVigenteDetalle.findMany({ where: { vigenteId }, select: { pesoCriterio: true, valorVigente: true } });
      const calc = calcularResultado(detalles.map((d) => ({ pesoCriterio: d.pesoCriterio, valorCalificacion: d.valorVigente })), vigente.valorMaximoEscala);
      const rangos = (vigente.rangosSnapshot as RangoItem[] | null) ?? [];
      const nivel = nivelParaPorcentaje(calc.porcentaje, rangos);
      await tx.diagnosticoVigente.update({ where: { id: vigenteId }, data: { puntajeObtenido: calc.puntajeObtenido, puntajeMaximo: calc.puntajeMaximo, porcentaje: calc.porcentaje, nivelCode: nivel?.code ?? null, nivelNombre: nivel?.nombre ?? null } });
      await recordAudit(tx, { actorUserId: refs.actorUserId ?? null, action: "UPDATE", entity: "DiagnosticoVigente", entityId: vigenteId, after: { porcentaje: calc.porcentaje, nivel: nivel?.code ?? null, cambios, revisiones } });
    }
    return { vigenteId, cambios, revisiones };
  }, TX);
}

/** Hook seguro para eventos: nunca interrumpe la operación principal si falla. */
export async function evaluarColegioTrasEvento(colegioId: string, refs: EvalRefs = {}): Promise<void> {
  try {
    await evaluarColegioCore(prisma, colegioId, refs);
  } catch {
    // La evolución del diagnóstico es complementaria; no debe abortar el evento operativo.
  }
}

/** Acción explícita de re-evaluación (jefatura/asesor con permiso de ver diagnósticos). */
export async function reevaluarColegio(colegioId: string): Promise<{ cambios: number; revisiones: number }> {
  const actor = await requirePermission("diagnosticos.ver");
  const r = await evaluarColegioCore(prisma, colegioId, { actorUserId: actor.id });
  return { cambios: r.cambios, revisiones: r.revisiones };
}

/** Corrección MANUAL de una nota vigente (requiere permiso administrativo + motivo). */
export async function ajustarNotaManual(input: { colegioId: string; criterioCode: string; notaCode: string; motivo: string }): Promise<void> {
  const actor = await requirePermission("diagnosticos.ajustar");
  if (!input.motivo.trim()) throw new ValidationError("El motivo del ajuste es obligatorio.");
  await prisma.$transaction(async (tx) => {
    const vigente = await tx.diagnosticoVigente.findUnique({ where: { colegioId: input.colegioId }, select: { id: true, escalaSnapshot: true, valorMaximoEscala: true, rangosSnapshot: true } });
    if (!vigente) throw new NotFoundError("El colegio no tiene diagnóstico vigente.");
    const escala = (vigente.escalaSnapshot as EscalaItem[]) ?? [];
    const valor = escala.find((e) => e.code === input.notaCode)?.valor;
    if (valor === undefined) throw new ValidationError("La calificación indicada no existe en la escala.");
    const det = await tx.diagnosticoVigenteDetalle.findFirst({ where: { vigenteId: vigente.id, criterioCode: input.criterioCode } });
    if (!det) throw new NotFoundError("El criterio no existe en el diagnóstico vigente.");
    if (det.notaVigenteCode === input.notaCode && det.estado === "VIGENTE") throw new ConflictError("La nota ya tiene ese valor.");
    await tx.diagnosticoVigenteDetalle.update({ where: { id: det.id }, data: { notaVigenteCode: input.notaCode, valorVigente: valor, origen: "MANUAL", estado: "VIGENTE", ultimaActualizacion: new Date() } });
    await tx.diagnosticoEvolucionLog.create({ data: { vigenteId: vigente.id, criterioCode: input.criterioCode, notaAnterior: det.notaVigenteCode, notaNueva: input.notaCode, motivo: input.motivo.trim(), disparadoPorUserId: actor.id, origenAutomatico: false } });
    const detalles = await tx.diagnosticoVigenteDetalle.findMany({ where: { vigenteId: vigente.id }, select: { pesoCriterio: true, valorVigente: true } });
    const calc = calcularResultado(detalles.map((d) => ({ pesoCriterio: d.pesoCriterio, valorCalificacion: d.valorVigente })), vigente.valorMaximoEscala);
    const nivel = nivelParaPorcentaje(calc.porcentaje, (vigente.rangosSnapshot as RangoItem[] | null) ?? []);
    await tx.diagnosticoVigente.update({ where: { id: vigente.id }, data: { puntajeObtenido: calc.puntajeObtenido, puntajeMaximo: calc.puntajeMaximo, porcentaje: calc.porcentaje, nivelCode: nivel?.code ?? null, nivelNombre: nivel?.nombre ?? null } });
    await recordAudit(tx, { actorUserId: actor.id, action: "UPDATE", entity: "DiagnosticoVigenteDetalle", entityId: det.id, before: { nota: det.notaVigenteCode }, after: { nota: input.notaCode, manual: true, motivo: input.motivo.trim() } });
  }, TX);
}
