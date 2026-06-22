import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/rbac";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { resolverRestriccionAsesor } from "@/modules/asesores/isolation";
import { findColegioAccesible } from "@/modules/colegios/access";
import { generarTicketDesdeAcuerdoEnTx } from "@/modules/tickets/services/ticket-service";
import * as repo from "@/modules/acuerdos/repositories/acuerdo-repository";
import type { AcuerdoCreateInput, AcuerdoUpdateInput } from "@/modules/acuerdos/schemas/acuerdo-schema";

const TX_OPTS = { timeout: 10_000, maxWait: 5_000 } as const;
type Restrict = { restrictToAsesorProfileId?: string };

const TRANSICIONES: Record<repo.EstadoAcuerdo, repo.EstadoAcuerdo[]> = {
  PENDIENTE: ["EN_PROGRESO", "CANCELADO"],
  EN_PROGRESO: ["CUMPLIDO", "CANCELADO"],
  CUMPLIDO: [],
  CANCELADO: [],
};
function puedeTransicionar(from: repo.EstadoAcuerdo, to: repo.EstadoAcuerdo): boolean {
  return TRANSICIONES[from]?.includes(to) ?? false;
}
function esTerminal(estado: repo.EstadoAcuerdo): boolean {
  return estado === "CUMPLIDO" || estado === "CANCELADO";
}

function parseFecha(value?: string): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

// ===================== Núcleos =====================

export async function crearAcuerdoCore(
  client: PrismaClient,
  input: { reunionId: string; data: AcuerdoCreateInput; actorUserId: string | null } & Restrict,
): Promise<{ id: string }> {
  const reunion = await repo.getReunion(input.reunionId, client);
  if (!reunion) throw new NotFoundError("La reunión no existe.");
  const colegio = await findColegioAccesible(reunion.colegioId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("La reunión no existe.");
  if (input.data.responsableUserId && !(await repo.findUsuarioActivo(input.data.responsableUserId, client))) {
    throw new ValidationError("El responsable indicado no es un usuario activo.");
  }

  return client.$transaction(async (tx) => {
    // El colegio del acuerdo SIEMPRE se deriva del de la reunión (coincidencia garantizada).
    const created = await repo.create(tx, {
      reunionId: input.reunionId,
      colegioId: reunion.colegioId,
      descripcion: input.data.descripcion,
      responsableUserId: input.data.responsableUserId ?? null,
      fechaLimite: parseFecha(input.data.fechaLimite),
      requiereTicket: input.data.requiereTicket,
    });
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "INSERT", entity: "Acuerdo", entityId: created.id, after: { reunionId: input.reunionId, colegioId: reunion.colegioId, requiereTicket: input.data.requiereTicket } });
    // Generación atómica del ticket en la MISMA transacción (sin eventos asíncronos).
    if (input.data.requiereTicket) {
      await generarTicketDesdeAcuerdoEnTx(
        tx,
        { acuerdoId: created.id, colegioId: reunion.colegioId, descripcion: input.data.descripcion, prioridadId: null, creadoPorUserId: input.actorUserId },
        new Date(),
      );
    }
    return created;
  }, TX_OPTS);
}

export async function actualizarAcuerdoCore(
  client: PrismaClient,
  input: { id: string; data: AcuerdoUpdateInput; actorUserId: string | null } & Restrict,
): Promise<void> {
  const acuerdo = await repo.getById(input.id, client);
  if (!acuerdo) throw new NotFoundError("El acuerdo no existe.");
  const colegio = await findColegioAccesible(acuerdo.colegioId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("El acuerdo no existe.");
  if (esTerminal(acuerdo.estado)) throw new ConflictError("Un acuerdo cumplido o cancelado no puede editarse.");
  if (input.data.responsableUserId && !(await repo.findUsuarioActivo(input.data.responsableUserId, client))) {
    throw new ValidationError("El responsable indicado no es un usuario activo.");
  }

  await client.$transaction(async (tx) => {
    // Bloquea el acuerdo para serializar el cambio de `requiereTicket` y la creación del ticket.
    const locked = await tx.$queryRaw<Array<{ requiereTicket: boolean; colegioId: string }>>`
      SELECT "requiereTicket", "colegioId" FROM "Acuerdo" WHERE "id" = ${input.id} AND "deletedAt" IS NULL FOR UPDATE
    `;
    if (locked.length === 0) throw new NotFoundError("El acuerdo no existe.");
    const antes = locked[0];

    await repo.update(tx, input.id, {
      descripcion: input.data.descripcion,
      responsableUserId: input.data.responsableUserId ?? null,
      fechaLimite: parseFecha(input.data.fechaLimite),
      requiereTicket: input.data.requiereTicket,
    });
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "Acuerdo", entityId: input.id, after: { descripcion: input.data.descripcion, requiereTicket: input.data.requiereTicket } });

    // Si requiereTicket pasa de false a true, se crea el ticket en la misma transacción.
    if (input.data.requiereTicket && !antes.requiereTicket) {
      await generarTicketDesdeAcuerdoEnTx(
        tx,
        { acuerdoId: input.id, colegioId: antes.colegioId, descripcion: input.data.descripcion, prioridadId: null, creadoPorUserId: input.actorUserId },
        new Date(),
      );
    }
  }, TX_OPTS);
}

export async function cambiarEstadoAcuerdoCore(
  client: PrismaClient,
  input: { id: string; estado: repo.EstadoAcuerdo; actorUserId: string | null } & Restrict,
): Promise<void> {
  const acuerdo = await repo.getById(input.id, client);
  if (!acuerdo) throw new NotFoundError("El acuerdo no existe.");
  const colegio = await findColegioAccesible(acuerdo.colegioId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("El acuerdo no existe.");
  if (!puedeTransicionar(acuerdo.estado, input.estado)) {
    throw new ConflictError(`Transición no permitida: ${acuerdo.estado} → ${input.estado}.`);
  }
  await client.$transaction(async (tx) => {
    await repo.setEstado(tx, input.id, input.estado);
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "Acuerdo", entityId: input.id, before: { estado: acuerdo.estado }, after: { estado: input.estado } });
  }, TX_OPTS);
}

export async function eliminarAcuerdoCore(
  client: PrismaClient,
  input: { id: string; actorUserId: string | null } & Restrict,
): Promise<void> {
  const acuerdo = await repo.getById(input.id, client);
  if (!acuerdo) throw new NotFoundError("El acuerdo no existe.");
  const colegio = await findColegioAccesible(acuerdo.colegioId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("El acuerdo no existe.");
  await client.$transaction(async (tx) => {
    await repo.softDelete(tx, input.id);
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "SOFT_DELETE", entity: "Acuerdo", entityId: input.id });
  }, TX_OPTS);
}

// ===================== Wrappers públicos =====================

async function restriccionDe(actor: CurrentUser): Promise<string | undefined> {
  const r = await resolverRestriccionAsesor(actor);
  if (r === "none") throw new NotFoundError("El recurso no existe.");
  return r;
}

export async function crearAcuerdo(reunionId: string, data: AcuerdoCreateInput): Promise<{ id: string }> {
  const actor = await requirePermission("acuerdos.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  return crearAcuerdoCore(prisma, { reunionId, data, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function actualizarAcuerdo(id: string, data: AcuerdoUpdateInput): Promise<void> {
  const actor = await requirePermission("acuerdos.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await actualizarAcuerdoCore(prisma, { id, data, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function cambiarEstadoAcuerdo(id: string, estado: repo.EstadoAcuerdo): Promise<void> {
  const actor = await requirePermission("acuerdos.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await cambiarEstadoAcuerdoCore(prisma, { id, estado, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function eliminarAcuerdo(id: string): Promise<void> {
  const actor = await requirePermission("acuerdos.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await eliminarAcuerdoCore(prisma, { id, actorUserId: actor.id, restrictToAsesorProfileId });
}
