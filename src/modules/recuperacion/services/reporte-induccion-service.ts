import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/rbac";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { resolverRestriccionAsesor } from "@/modules/asesores/isolation";
import { reporteMinimoValido } from "@/modules/recuperacion/induccion-estado";
import * as repo from "@/modules/recuperacion/repositories/reporte-induccion-repository";
import { findResponsableAsesorDeColegio } from "@/modules/recuperacion/repositories/plan-repository";
import { reporteInduccionSchema, type ReporteInduccionInput } from "@/modules/recuperacion/schemas/reporte-induccion-schema";
import { evidenciaInduccionSchema, type EvidenciaInduccionInput } from "@/modules/recuperacion/schemas/evidencia-induccion-schema";
import { evaluarColegioTrasEvento } from "@/modules/diagnosticos/services/evolucion-service";

const TX_OPTS = { timeout: 10_000, maxWait: 5_000 } as const;
type Restrict = { restrictToAsesorProfileId?: string };

function parseFecha(value: string): Date | null {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Registra un reporte de inducción (con historial: NO sobrescribe los anteriores).
 * Si `cerrar` es verdadero exige la evidencia mínima válida y que las tareas estén
 * al 100% (el reporte complementa, no reemplaza, el avance). No realiza autorización.
 */
export async function registrarReporteCore(
  client: PrismaClient,
  input: ReporteInduccionInput & { creadoPorUserId: string | null } & Restrict,
): Promise<{ id: string }> {
  const ind = await repo.getPlanInduccionAccesible(input.planInduccionId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!ind) throw new NotFoundError("La inducción del plan no existe.");

  const proximaFecha = parseFecha(input.proximaFecha);
  if (!proximaFecha) throw new ValidationError("La próxima fecha es inválida.");

  // El responsable NO lo elige el cliente: se toma del asesor con asignación ACTIVA
  // del colegio (snapshot del momento). Si no hay asesor activo, queda sin responsable.
  const responsableUserId = await findResponsableAsesorDeColegio(ind.colegioId, client);

  const campos = {
    responsableUserId,
    registroHelpdesk: input.registroHelpdesk ?? null,
    capturaUrl: input.capturaUrl ?? null,
    grabacionUrl: input.grabacionUrl ?? null,
    acuerdosCierre: input.acuerdosCierre ?? null,
    proximaAccion: input.proximaAccion,
    proximaFecha,
  };

  const cerrar = input.cerrar === true;
  if (cerrar) {
    if (!reporteMinimoValido(campos)) {
      throw new ValidationError("Para cerrar la inducción falta evidencia mínima: responsable, registro Helpdesk, captura o grabación, acuerdos de cierre, próxima acción y próxima fecha.");
    }
    if (ind.progreso < 100) {
      throw new ConflictError("No se puede cerrar la inducción: sus tareas no están al 100%.");
    }
  }

  return client.$transaction(async (tx) => {
    const created = await repo.createReporte(tx, {
      planInduccionId: input.planInduccionId,
      ...campos,
      observaciones: input.observaciones ?? null,
      estado: cerrar ? "CERRADO" : "EN_PROGRESO",
      creadoPorUserId: input.creadoPorUserId,
      reunionId: input.reunionId ?? null,
    });
    await recordAudit(tx, {
      actorUserId: input.creadoPorUserId,
      action: "INSERT",
      entity: "ReporteInduccion",
      entityId: created.id,
      after: { planInduccionId: input.planInduccionId, estado: cerrar ? "CERRADO" : "EN_PROGRESO" },
    });
    return created;
  }, TX_OPTS);
}

// ===================== Wrappers públicos =====================

async function restriccionDe(actor: CurrentUser): Promise<string | undefined> {
  const r = await resolverRestriccionAsesor(actor);
  if (r === "none") throw new NotFoundError("El recurso no existe.");
  return r;
}

/** Registrar reporte: ejecución operativa del asesor (recuperacion.editar). */
export async function registrarReporte(input: ReporteInduccionInput): Promise<{ id: string }> {
  const actor = await requirePermission("recuperacion.editar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const data = reporteInduccionSchema.parse(input);
  const created = await registrarReporteCore(prisma, { ...data, creadoPorUserId: actor.id, restrictToAsesorProfileId });
  // Evolución automática del diagnóstico (complementaria; no aborta el registro del reporte).
  const ind = await repo.getPlanInduccionAccesible(data.planInduccionId, prisma);
  if (ind) await evaluarColegioTrasEvento(ind.colegioId, { actorUserId: actor.id, planInduccionId: data.planInduccionId, reporteId: created.id });
  return created;
}

/**
 * Registra EVIDENCIA de una inducción: una constancia mínima (comentario + enlace
 * opcional). Reutiliza la tabla `ReporteInduccion` (sin migración) guardando solo el
 * comentario en `observaciones` y el enlace en `capturaUrl`; el resto queda nulo. NO
 * dispara evolución del diagnóstico ni exige próxima fecha/acción. La fecha (`createdAt`)
 * y el autor (`creadoPorUserId`) son automáticos. No realiza autorización.
 */
export async function registrarEvidenciaCore(
  client: PrismaClient,
  input: EvidenciaInduccionInput & { creadoPorUserId: string | null } & Restrict,
): Promise<{ id: string }> {
  const ind = await repo.getPlanInduccionAccesible(input.planInduccionId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!ind) throw new NotFoundError("La inducción del plan no existe.");

  return client.$transaction(async (tx) => {
    const created = await repo.createReporte(tx, {
      planInduccionId: input.planInduccionId,
      responsableUserId: null,
      registroHelpdesk: null,
      capturaUrl: input.enlace ?? null,
      grabacionUrl: null,
      acuerdosCierre: null,
      proximaAccion: null,
      proximaFecha: null,
      observaciones: input.comentario,
      estado: "EN_PROGRESO",
      creadoPorUserId: input.creadoPorUserId,
      reunionId: null,
    });
    await recordAudit(tx, {
      actorUserId: input.creadoPorUserId,
      action: "INSERT",
      entity: "ReporteInduccion",
      entityId: created.id,
      after: { planInduccionId: input.planInduccionId, evidencia: true },
    });
    return created;
  }, TX_OPTS);
}

/** Registrar evidencia: ejecución operativa del asesor (recuperacion.editar). */
export async function registrarEvidencia(input: EvidenciaInduccionInput): Promise<{ id: string }> {
  const actor = await requirePermission("recuperacion.editar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const data = evidenciaInduccionSchema.parse(input);
  return registrarEvidenciaCore(prisma, { ...data, creadoPorUserId: actor.id, restrictToAsesorProfileId });
}
