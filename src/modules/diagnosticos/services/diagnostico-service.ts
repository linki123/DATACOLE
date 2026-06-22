import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/rbac";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { resolverRestriccionAsesor } from "@/modules/asesores/isolation";
import {
  calcularResultado,
  nivelParaPorcentaje,
  valorMaximoEscala,
  validarRangos,
  type EscalaItem,
} from "@/modules/diagnosticos/calculo";
import {
  getEscalaActiva,
  getModulosConCriteriosActivos,
  getRangosActivos,
} from "@/modules/configuracion/repositories/diagnostico-config-repository";
import * as repo from "@/modules/diagnosticos/repositories/diagnostico-repository";
import { generarPlanEnTx } from "@/modules/recuperacion/services/plan-service";
import type { RespuestasInput } from "@/modules/diagnosticos/schemas/diagnostico-schema";
import type { DiagnosticoDetail, DiagnosticoListItem } from "@/modules/diagnosticos/types";

const TX_OPTS = { timeout: 10_000, maxWait: 5_000 } as const;

type Restrict = { restrictToAsesorProfileId?: string };

// ===================== Núcleos transaccionales (parametrizados por cliente) =====================

/**
 * Crea un borrador congelando la configuración vigente (escala, módulos/criterios
 * activos, orden y pesos). Aplica aislamiento si se pasa `restrictToAsesorProfileId`.
 * No realiza autorización (la hace el wrapper público).
 */
export async function crearBorradorCore(
  client: PrismaClient,
  input: { colegioId: string; creadoPorUserId: string | null } & Restrict,
): Promise<{ id: string }> {
  const colegio = await repo.findColegioAccesible(input.colegioId, client, {
    restrictToAsesorProfileId: input.restrictToAsesorProfileId,
  });
  if (!colegio) throw new NotFoundError("El colegio no existe.");

  const escala = await getEscalaActiva(client);
  if (escala.length === 0) {
    throw new ValidationError("No hay calificaciones activas configuradas. Configura la escala antes de iniciar.");
  }
  const valorMax = valorMaximoEscala(escala);
  if (valorMax <= 0) throw new ValidationError("La escala activa no tiene un valor máximo positivo.");

  const modulos = await getModulosConCriteriosActivos(client);
  if (modulos.length === 0) throw new ValidationError("No hay módulos activos configurados.");
  const sinCriterios = modulos.filter((m) => m.criterios.length === 0).map((m) => m.nombre);
  if (sinCriterios.length > 0) {
    throw new ValidationError(`Hay módulos activos sin criterios: ${sinCriterios.join(", ")}. Configúralos antes de iniciar.`);
  }

  const existing = await repo.findExistingDraft(input.colegioId, client);
  if (existing) {
    throw new ConflictError("Ya existe un diagnóstico en borrador para este colegio. Finalízalo o continúa con él.");
  }

  let orden = 0;
  const detalles = modulos.flatMap((m) =>
    m.criterios.map((c) => ({
      criterioId: c.id,
      moduloCode: m.code,
      moduloNombre: m.nombre,
      criterioCode: c.code,
      criterioNombre: c.nombre,
      orden: orden++,
      pesoCriterio: c.peso,
    })),
  );

  return client.$transaction(async (tx) => {
    const created = await repo.createDraft(tx, {
      colegioId: input.colegioId,
      creadoPorUserId: input.creadoPorUserId,
      escalaSnapshot: escala,
      valorMaximoEscala: valorMax,
      detalles,
    });
    await recordAudit(tx, {
      actorUserId: input.creadoPorUserId,
      action: "INSERT",
      entity: "Diagnostico",
      entityId: created.id,
      after: { colegioId: input.colegioId, estado: "BORRADOR", criterios: detalles.length },
    });
    return created;
  }, TX_OPTS);
}

/** Guarda respuestas de un borrador validando contra el snapshot congelado. */
export async function guardarRespuestasCore(
  client: PrismaClient,
  input: { id: string; actorUserId: string | null; respuestas: RespuestasInput["respuestas"] },
): Promise<void> {
  const diag = await repo.getById(input.id, client);
  if (!diag) throw new NotFoundError("El diagnóstico no existe.");
  if (diag.estado !== "BORRADOR") throw new ConflictError("Un diagnóstico finalizado no puede editarse.");

  const escalaCodes = new Set(diag.escala.map((e) => e.code));
  const criterioCodes = new Set(diag.detalles.map((d) => d.criterioCode));
  for (const r of input.respuestas) {
    if (!criterioCodes.has(r.criterioCode)) throw new ValidationError("Una de las respuestas no corresponde a este diagnóstico.");
    if (!escalaCodes.has(r.calificacionCode)) throw new ValidationError("Una de las calificaciones no pertenece a la escala del diagnóstico.");
  }

  await client.$transaction(async (tx) => {
    for (const r of input.respuestas) {
      await repo.setRespuesta(tx, input.id, r.criterioCode, r.calificacionCode);
    }
    await recordAudit(tx, {
      actorUserId: input.actorUserId,
      action: "UPDATE",
      entity: "Diagnostico",
      entityId: input.id,
      after: { respuestas: input.respuestas.length },
    });
  }, TX_OPTS);
}

/**
 * Finaliza un borrador: exige todas las respuestas, calcula en servidor, congela
 * rangos y resultado, y cambia BORRADOR → FINALIZADO mediante actualización
 * condicional (solo una operación concurrente puede ganar).
 */
export async function finalizarCore(
  client: PrismaClient,
  input: { id: string; finalizadoPorUserId: string | null },
): Promise<{ planId: string | null; planCreado: boolean }> {
  const rangos = await getRangosActivos(client);
  const validacionRangos = validarRangos(rangos);
  if (!validacionRangos.ok) {
    throw new ConflictError(`La configuración de rangos de salud es inválida (${validacionRangos.error}). Corrígela antes de finalizar.`);
  }

  return client.$transaction(async (tx) => {
    const diag = await repo.getForFinalize(input.id, tx);
    if (!diag) throw new NotFoundError("El diagnóstico no existe.");
    if (diag.estado !== "BORRADOR") throw new ConflictError("El diagnóstico ya fue finalizado.");
    const sinResponder = diag.detalles.filter((d) => d.calificacionCode === null);
    if (sinResponder.length > 0) {
      throw new ValidationError(`Faltan ${sinResponder.length} criterio(s) por responder antes de finalizar.`);
    }

    const escala = (diag.escalaSnapshot as unknown as EscalaItem[]) ?? [];
    const porCode = new Map(escala.map((e) => [e.code, e]));
    const valorMax = diag.valorMaximoEscala;

    const detallesCalc = diag.detalles.map((d) => {
      const cal = porCode.get(d.calificacionCode as string);
      if (!cal) throw new ConflictError("La calificación seleccionada ya no existe en la escala del diagnóstico.");
      return { detalleId: d.id, etiqueta: cal.etiqueta, valor: cal.valor, pesoCriterio: d.pesoCriterio };
    });

    const calculo = calcularResultado(
      detallesCalc.map((d) => ({ pesoCriterio: d.pesoCriterio, valorCalificacion: d.valor })),
      valorMax,
    );
    const nivel = nivelParaPorcentaje(calculo.porcentaje, rangos);

    const count = await repo.finalizeConditional(tx, input.id, {
      finalizadoPorUserId: input.finalizadoPorUserId,
      puntajeObtenido: calculo.puntajeObtenido,
      puntajeMaximo: calculo.puntajeMaximo,
      porcentaje: calculo.porcentaje,
      nivelCode: nivel?.code ?? null,
      nivelNombre: nivel?.nombre ?? null,
      rangosSnapshot: rangos,
    });
    if (count === 0) throw new ConflictError("El diagnóstico ya fue finalizado por otra operación.");

    for (let i = 0; i < detallesCalc.length; i++) {
      const d = detallesCalc[i];
      await repo.snapshotDetalle(tx, d.detalleId, {
        calificacionEtiqueta: d.etiqueta,
        valorCalificacion: d.valor,
        aporte: calculo.aportes[i],
      });
    }

    await recordAudit(tx, {
      actorUserId: input.finalizadoPorUserId,
      action: "UPDATE",
      entity: "Diagnostico",
      entityId: input.id,
      before: { estado: "BORRADOR" },
      after: { estado: "FINALIZADO", porcentaje: calculo.porcentaje, nivelCode: nivel?.code ?? null },
    });

    // El plan YA existe (se crea al registrar el colegio). Finalizar NO crea un
    // segundo plan: solo ENLAZA este diagnóstico al plan vigente como seguimiento,
    // sin tocar el progreso. Si por datos antiguos el colegio no tuviera plan, se crea.
    const r = await generarPlanEnTx(tx, {
      colegioId: diag.colegioId,
      diagnosticoId: input.id,
      nivelCode: nivel?.code ?? null,
      actorUserId: input.finalizadoPorUserId,
    });
    return { planId: r.planId, planCreado: r.creado };
  }, TX_OPTS);
}

// ===================== Wrappers públicos (autorización + aislamiento) =====================

async function resolverRestriccion(actor: CurrentUser): Promise<string | undefined> {
  const restriccion = await resolverRestriccionAsesor(actor);
  if (restriccion === "none") throw new NotFoundError("El recurso no existe.");
  return restriccion;
}

export async function crearBorrador(input: { colegioId: string }): Promise<{ id: string }> {
  const actor = await requirePermission("diagnosticos.crear");
  const restrictToAsesorProfileId = await resolverRestriccion(actor);
  return crearBorradorCore(prisma, { colegioId: input.colegioId, creadoPorUserId: actor.id, restrictToAsesorProfileId });
}

export async function guardarRespuestas(id: string, input: RespuestasInput): Promise<void> {
  const actor = await requirePermission("diagnosticos.editar");
  const restrictToAsesorProfileId = await resolverRestriccion(actor);
  const diag = await repo.getById(id, prisma, { restrictToAsesorProfileId });
  if (!diag) throw new NotFoundError("El diagnóstico no existe.");
  await guardarRespuestasCore(prisma, { id, actorUserId: actor.id, respuestas: input.respuestas });
}

export async function finalizar(id: string): Promise<{ planId: string | null; planCreado: boolean }> {
  const actor = await requirePermission("diagnosticos.finalizar");
  const restrictToAsesorProfileId = await resolverRestriccion(actor);
  const accesible = await repo.getById(id, prisma, { restrictToAsesorProfileId });
  if (!accesible) throw new NotFoundError("El diagnóstico no existe.");
  return finalizarCore(prisma, { id, finalizadoPorUserId: actor.id });
}

export async function getDiagnosticoDetail(id: string): Promise<DiagnosticoDetail> {
  const actor = await requirePermission("diagnosticos.ver");
  const restrictToAsesorProfileId = await resolverRestriccion(actor);
  const diag = await repo.getById(id, prisma, { restrictToAsesorProfileId });
  if (!diag) throw new NotFoundError("El diagnóstico no existe.");
  return diag;
}

export async function listDiagnosticosPorColegio(colegioId: string): Promise<DiagnosticoListItem[]> {
  const actor = await requirePermission("diagnosticos.ver");
  const restrictToAsesorProfileId = await resolverRestriccion(actor);
  const colegio = await repo.findColegioAccesible(colegioId, prisma, { restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("El colegio no existe.");
  return repo.listByColegio(colegioId);
}
