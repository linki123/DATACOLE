import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import type { DbClient } from "@/lib/db";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/rbac";
import { buildPaginatedResult, normalizePagination, type PaginatedResult, type PaginationInput } from "@/lib/pagination";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { resolverRestriccionAsesor } from "@/modules/asesores/isolation";
import { findColegioAccesible } from "@/modules/colegios/access";
import * as colegioRepo from "@/modules/colegios/repositories/colegio-repository";
import { listCategoriasActivas, listPrioridadesActivas } from "@/modules/configuracion/repositories/ticket-config-repository";
import { esTerminal } from "@/modules/tickets/estados";
import { resolverPolitica, type SlaSnapshot } from "@/modules/tickets/sla";
import * as repo from "@/modules/tickets/repositories/ticket-repository";
import type { CrearTicketInput } from "@/modules/tickets/schemas/ticket-schema";
import type { TicketDetail, TicketListItem } from "@/modules/tickets/types";

const TX_OPTS = { timeout: 10_000, maxWait: 5_000 } as const;
const HORA_MS = 3_600_000;
type Restrict = { restrictToAsesorProfileId?: string };
type Actor = { actorUserId: string | null; actorNombre: string | null };

export type ConstruirTicketInput = {
  colegioId: string;
  acuerdoId: string | null;
  asunto: string;
  descripcion: string | null;
  categoriaId: string;
  prioridadId: string;
  creadoPorUserId: string | null;
};

/**
 * Crea el ticket DENTRO de una transacción dada (reutilizable por la creación
 * manual y por la generación atómica desde un acuerdo). Resuelve la política SLA
 * de forma determinista y congela el snapshot. No realiza autorización.
 */
export async function construirTicketEnTransaccion(tx: DbClient, input: ConstruirTicketInput, ahora: Date): Promise<{ id: string }> {
  const categoria = await tx.categoriaTicket.findFirst({ where: { id: input.categoriaId, activo: true, deletedAt: null }, select: { code: true } });
  if (!categoria) throw new ValidationError("La categoría no existe o está inactiva.");
  const prioridad = await tx.prioridad.findFirst({ where: { id: input.prioridadId, activo: true, deletedAt: null }, select: { code: true } });
  if (!prioridad) throw new ValidationError("La prioridad no existe o está inactiva.");

  const policies = await repo.listSlaPoliciesActivas(tx);
  const resolucion = resolverPolitica(policies, { categoriaId: input.categoriaId, prioridadId: input.prioridadId });
  if (!resolucion.ok) {
    if (resolucion.motivo === "AMBIGUA") throw new ConflictError("Configuración SLA ambigua para esta categoría/prioridad.");
    throw new ValidationError("No hay una política SLA aplicable. Configura una política antes de crear el ticket.");
  }
  const policy = resolucion.policy;

  const snapshot: SlaSnapshot = {
    policyCode: policy.code,
    policyNombre: policy.nombre,
    resolucionHoras: policy.resolucionHoras,
    primeraRespuestaHoras: policy.primeraRespuestaHoras,
    proximoAVencerHoras: policy.proximoAVencerHoras,
    prioridadCode: prioridad.code,
    categoriaCode: categoria.code,
    fechaBaseISO: ahora.toISOString(),
  };
  const fechaLimite = new Date(ahora.getTime() + policy.resolucionHoras * HORA_MS);
  const fechaLimitePrimeraRespuesta = policy.primeraRespuestaHoras !== null ? new Date(ahora.getTime() + policy.primeraRespuestaHoras * HORA_MS) : null;

  const created = await repo.create(tx, {
    colegioId: input.colegioId,
    acuerdoId: input.acuerdoId,
    creadoPorUserId: input.creadoPorUserId,
    asignadoUserId: null,
    categoriaId: input.categoriaId,
    prioridadId: input.prioridadId,
    slaPolicyId: policy.id,
    asunto: input.asunto,
    descripcion: input.descripcion,
    fechaLimite,
    fechaLimitePrimeraRespuesta,
    slaSnapshot: snapshot,
  });
  await recordAudit(tx, {
    actorUserId: input.creadoPorUserId,
    action: "INSERT",
    entity: "Ticket",
    entityId: created.id,
    after: { colegioId: input.colegioId, acuerdoId: input.acuerdoId, categoriaId: input.categoriaId, prioridadId: input.prioridadId, slaPolicy: policy.code },
  });
  return created;
}

/**
 * Genera el ticket de un acuerdo DENTRO de la transacción del acuerdo (atómico).
 * Idempotente: si ya existe ticket para el acuerdo, lo devuelve. Usa la categoría
 * estable `ACUERDO` y la prioridad del acuerdo (o `MEDIA` por defecto).
 */
export async function generarTicketDesdeAcuerdoEnTx(
  tx: DbClient,
  input: { acuerdoId: string; colegioId: string; descripcion: string; prioridadId: string | null; creadoPorUserId: string | null },
  ahora: Date,
): Promise<{ id: string }> {
  const existente = await repo.findTicketByAcuerdo(input.acuerdoId, tx);
  if (existente) return existente;
  const categoria = await repo.findCategoriaByCode("ACUERDO", tx);
  if (!categoria) throw new ValidationError("Configura la categoría de ticket 'ACUERDO' antes de generar tickets desde acuerdos.");
  let prioridadId = input.prioridadId;
  if (!prioridadId) {
    const porDefecto = await repo.findPrioridadByCode("MEDIA", tx);
    if (!porDefecto) throw new ValidationError("Configura la prioridad 'MEDIA' o asigna una prioridad al acuerdo.");
    prioridadId = porDefecto.id;
  }
  return construirTicketEnTransaccion(
    tx,
    {
      colegioId: input.colegioId,
      acuerdoId: input.acuerdoId,
      asunto: `Acuerdo: ${input.descripcion.slice(0, 160)}`,
      descripcion: input.descripcion,
      categoriaId: categoria.id,
      prioridadId,
      creadoPorUserId: input.creadoPorUserId,
    },
    ahora,
  );
}

// ===================== Núcleos =====================

export async function crearTicketCore(
  client: PrismaClient,
  input: ConstruirTicketInput & Restrict,
  ahora: Date = new Date(),
): Promise<{ id: string }> {
  const colegio = await findColegioAccesible(input.colegioId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("El colegio no existe.");
  // Idempotencia para tickets de acuerdo: si ya existe, devuelve el existente.
  if (input.acuerdoId) {
    const existente = await repo.findTicketByAcuerdo(input.acuerdoId, client);
    if (existente) return existente;
  }
  try {
    return await client.$transaction((tx) => construirTicketEnTransaccion(tx, input, ahora), TX_OPTS);
  } catch (error) {
    if (repo.isUniqueViolation(error) && input.acuerdoId) {
      const existente = await repo.findTicketByAcuerdo(input.acuerdoId, client);
      if (existente) return existente;
      throw new ConflictError("Ya existe un ticket para este acuerdo.");
    }
    throw error;
  }
}

async function acceso(client: PrismaClient, id: string, restrict?: string) {
  const ticket = await repo.getEstado(id, client, { restrictToAsesorProfileId: restrict });
  if (!ticket) throw new NotFoundError("El ticket no existe.");
  return ticket;
}

async function fijarPrimeraRespuesta(tx: DbClient, id: string, actor: Actor, ahora: Date): Promise<void> {
  const count = await repo.registrarPrimeraRespuesta(tx, id, ahora);
  if (count === 1) {
    await repo.registrarEvento(tx, { ticketId: id, autorUserId: actor.actorUserId, autorNombre: actor.actorNombre, tipo: "PRIMERA_RESPUESTA" });
  }
}

/** Asignación/reasignación a OTRO usuario (jefatura). Valida que el destino sea un responsable válido. */
export async function asignarCore(client: PrismaClient, input: { id: string; asignadoUserId: string } & Actor & Restrict, ahora: Date = new Date()): Promise<void> {
  const ticket = await acceso(client, input.id, input.restrictToAsesorProfileId);
  if (esTerminal(ticket.estado) || ticket.estado === "RESUELTO") throw new ConflictError("No se puede asignar un ticket en su estado actual.");
  if (!(await repo.findUsuarioAsignable(input.asignadoUserId, client))) throw new ValidationError("El responsable no es un usuario activo autorizado para atender tickets.");
  await client.$transaction(async (tx) => {
    const previo = ticket.asignadoUserId;
    const count = ticket.estado === "ABIERTO" ? await repo.asignarDesdeAbierto(tx, input.id, input.asignadoUserId, ahora) : await repo.reasignar(tx, input.id, input.asignadoUserId);
    if (count === 0) throw new ConflictError("El ticket cambió de estado; recarga e intenta de nuevo.");
    await repo.registrarEvento(tx, { ticketId: input.id, autorUserId: input.actorUserId, autorNombre: input.actorNombre, tipo: "ASIGNACION", antes: previo ? { asignadoUserId: previo } : null, despues: { asignadoUserId: input.asignadoUserId } });
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "Ticket", entityId: input.id, before: { asignadoUserId: previo }, after: { asignadoUserId: input.asignadoUserId } });
  }, TX_OPTS);
}

/**
 * Autoasignación («Tomar ticket»). Segura ante concurrencia: solo gana si el ticket
 * está ABIERTO y SIN responsable. Idempotente si ya está asignado al mismo usuario.
 * El responsable es SIEMPRE el usuario autenticado (no se acepta otro id).
 */
export async function tomarCore(client: PrismaClient, input: { id: string; userId: string; actorNombre: string | null } & Restrict, ahora: Date = new Date()): Promise<void> {
  const ticket = await acceso(client, input.id, input.restrictToAsesorProfileId);
  // Idempotente: ya es suyo (asignado/en progreso) → no duplica eventos.
  if ((ticket.estado === "ASIGNADO" || ticket.estado === "EN_PROGRESO") && ticket.asignadoUserId === input.userId) return;
  if (ticket.asignadoUserId && ticket.asignadoUserId !== input.userId) throw new ConflictError("El ticket ya está asignado a otra persona.");
  if (ticket.estado !== "ABIERTO") throw new ConflictError("Solo se puede tomar un ticket disponible (abierto y sin responsable).");
  await client.$transaction(async (tx) => {
    const count = await repo.tomarSiDisponible(tx, input.id, input.userId, ahora);
    if (count === 0) throw new ConflictError("Otro usuario tomó el ticket primero. Recarga e intenta de nuevo.");
    await repo.registrarEvento(tx, { ticketId: input.id, autorUserId: input.userId, autorNombre: input.actorNombre, tipo: "ASIGNACION", despues: { asignadoUserId: input.userId } });
  }, TX_OPTS);
}

/** Retira el responsable (jefatura): vuelve el ticket a ABIERTO sin responsable. */
export async function retirarAsignacionCore(client: PrismaClient, input: { id: string } & Actor & Restrict): Promise<void> {
  const ticket = await acceso(client, input.id, input.restrictToAsesorProfileId);
  if (!ticket.asignadoUserId) return; // idempotente
  if (esTerminal(ticket.estado) || ticket.estado === "RESUELTO") throw new ConflictError("No se puede retirar el responsable en el estado actual.");
  await client.$transaction(async (tx) => {
    const count = await repo.retirarAsignacion(tx, input.id);
    if (count === 0) throw new ConflictError("El ticket cambió de estado; recarga e intenta de nuevo.");
    await repo.registrarEvento(tx, { ticketId: input.id, autorUserId: input.actorUserId, autorNombre: input.actorNombre, tipo: "ASIGNACION", antes: { asignadoUserId: ticket.asignadoUserId }, despues: { asignadoUserId: null } });
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "Ticket", entityId: input.id, before: { asignadoUserId: ticket.asignadoUserId }, after: { asignadoUserId: null } });
  }, TX_OPTS);
}

export async function iniciarCore(client: PrismaClient, input: { id: string } & Actor & Restrict, ahora: Date = new Date()): Promise<void> {
  const ticket = await acceso(client, input.id, input.restrictToAsesorProfileId);
  if (!ticket.asignadoUserId || !(await repo.findUsuarioActivo(ticket.asignadoUserId, client))) {
    throw new ConflictError("El ticket requiere un responsable activo para pasar a En progreso.");
  }
  await client.$transaction(async (tx) => {
    const count = await repo.iniciar(tx, input.id);
    if (count === 0) throw new ConflictError("El ticket no está asignado o ya cambió de estado.");
    await repo.registrarEvento(tx, { ticketId: input.id, autorUserId: input.actorUserId, autorNombre: input.actorNombre, tipo: "CAMBIO_ESTADO", antes: { estado: "ASIGNADO" }, despues: { estado: "EN_PROGRESO" } });
    await fijarPrimeraRespuesta(tx, input.id, input, ahora);
  }, TX_OPTS);
}

export async function resolverCore(client: PrismaClient, input: { id: string; nota: string; urlExterna?: string } & Actor & Restrict, ahora: Date = new Date()): Promise<void> {
  if (!input.nota || !input.nota.trim()) throw new ValidationError("La nota de resolución es obligatoria.");
  await acceso(client, input.id, input.restrictToAsesorProfileId);
  await client.$transaction(async (tx) => {
    const count = await repo.resolver(tx, input.id, input.actorUserId, ahora);
    if (count === 0) throw new ConflictError("El ticket no está en progreso o ya fue resuelto.");
    await repo.registrarEvento(tx, { ticketId: input.id, autorUserId: input.actorUserId, autorNombre: input.actorNombre, tipo: "RESOLUCION", comentario: input.nota, antes: { estado: "EN_PROGRESO" }, despues: { estado: "RESUELTO" } });
    if (input.urlExterna) {
      await tx.ticketAdjunto.create({ data: { ticketId: input.id, tipo: "URL", nombre: input.urlExterna, urlExterna: input.urlExterna, subidoPorUserId: input.actorUserId, subidoPorNombre: input.actorNombre } });
    }
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "Ticket", entityId: input.id, after: { estado: "RESUELTO" } });
  }, TX_OPTS);
}

export async function cerrarCore(client: PrismaClient, input: { id: string } & Actor & Restrict, ahora: Date = new Date()): Promise<void> {
  await acceso(client, input.id, input.restrictToAsesorProfileId);
  await client.$transaction(async (tx) => {
    const count = await repo.cerrar(tx, input.id, input.actorUserId, ahora);
    if (count === 0) throw new ConflictError("El ticket no está resuelto o ya fue cerrado.");
    await repo.registrarEvento(tx, { ticketId: input.id, autorUserId: input.actorUserId, autorNombre: input.actorNombre, tipo: "CIERRE", antes: { estado: "RESUELTO" }, despues: { estado: "CERRADO" } });
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "Ticket", entityId: input.id, after: { estado: "CERRADO" } });
  }, TX_OPTS);
}

/** Reapertura administrativa (jefatura): exige motivo, RESUELTO → EN_PROGRESO, evento + auditoría. */
export async function reabrirCore(client: PrismaClient, input: { id: string; motivo: string } & Actor & Restrict): Promise<void> {
  if (!input.motivo || !input.motivo.trim()) throw new ValidationError("El motivo de reapertura es obligatorio.");
  await acceso(client, input.id, input.restrictToAsesorProfileId);
  await client.$transaction(async (tx) => {
    const count = await repo.reabrir(tx, input.id);
    if (count === 0) throw new ConflictError("Solo puede reabrirse un ticket resuelto.");
    await repo.registrarEvento(tx, { ticketId: input.id, autorUserId: input.actorUserId, autorNombre: input.actorNombre, tipo: "REAPERTURA", comentario: input.motivo, antes: { estado: "RESUELTO" }, despues: { estado: "EN_PROGRESO" } });
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "Ticket", entityId: input.id, after: { estado: "EN_PROGRESO", reabierto: true, motivo: input.motivo } });
  }, TX_OPTS);
}

export async function cancelarCore(client: PrismaClient, input: { id: string } & Actor & Restrict, ahora: Date = new Date()): Promise<void> {
  await acceso(client, input.id, input.restrictToAsesorProfileId);
  await client.$transaction(async (tx) => {
    const count = await repo.cancelar(tx, input.id, ahora);
    if (count === 0) throw new ConflictError("El ticket no puede cancelarse en su estado actual.");
    await repo.registrarEvento(tx, { ticketId: input.id, autorUserId: input.actorUserId, autorNombre: input.actorNombre, tipo: "CANCELACION", despues: { estado: "CANCELADO" } });
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "UPDATE", entity: "Ticket", entityId: input.id, after: { estado: "CANCELADO" } });
  }, TX_OPTS);
}

export async function comentarCore(client: PrismaClient, input: { id: string; comentario: string } & Actor & Restrict, ahora: Date = new Date()): Promise<void> {
  const ticket = await acceso(client, input.id, input.restrictToAsesorProfileId);
  // RESUELTO/CERRADO/CANCELADO son de solo lectura: no se comenta (reapertura es de jefatura).
  if (esTerminal(ticket.estado) || ticket.estado === "RESUELTO") throw new ConflictError("No se puede comentar un ticket resuelto o cerrado.");
  await client.$transaction(async (tx) => {
    await repo.registrarEvento(tx, { ticketId: input.id, autorUserId: input.actorUserId, autorNombre: input.actorNombre, tipo: "COMENTARIO", comentario: input.comentario });
    // Primer comentario del responsable cuenta como primera respuesta.
    if (input.actorUserId && input.actorUserId === ticket.asignadoUserId && !ticket.fechaPrimeraRespuesta && !esTerminal(ticket.estado)) {
      await fijarPrimeraRespuesta(tx, input.id, input, ahora);
    }
  }, TX_OPTS);
}

export async function cambiarPrioridadCore(client: PrismaClient, input: { id: string; prioridadId: string } & Actor & Restrict): Promise<void> {
  const ticket = await acceso(client, input.id, input.restrictToAsesorProfileId);
  if (esTerminal(ticket.estado) || ticket.estado === "RESUELTO") throw new ConflictError("No se modifica la prioridad de un ticket resuelto o terminal.");
  if (!(await repo.findPrioridadActiva(input.prioridadId, client))) throw new ValidationError("La prioridad no existe o está inactiva.");
  await client.$transaction(async (tx) => {
    await repo.setPrioridad(tx, input.id, input.prioridadId);
    await repo.registrarEvento(tx, { ticketId: input.id, autorUserId: input.actorUserId, autorNombre: input.actorNombre, tipo: "CAMBIO_PRIORIDAD", despues: { prioridadId: input.prioridadId } });
  }, TX_OPTS);
}

export async function cambiarCategoriaCore(client: PrismaClient, input: { id: string; categoriaId: string } & Actor & Restrict): Promise<void> {
  const ticket = await acceso(client, input.id, input.restrictToAsesorProfileId);
  if (esTerminal(ticket.estado) || ticket.estado === "RESUELTO") throw new ConflictError("No se modifica la categoría de un ticket resuelto o terminal.");
  if (!(await repo.findCategoriaActiva(input.categoriaId, client))) throw new ValidationError("La categoría no existe o está inactiva.");
  await client.$transaction(async (tx) => {
    await repo.setCategoria(tx, input.id, input.categoriaId);
    await repo.registrarEvento(tx, { ticketId: input.id, autorUserId: input.actorUserId, autorNombre: input.actorNombre, tipo: "CAMBIO_CATEGORIA", despues: { categoriaId: input.categoriaId } });
  }, TX_OPTS);
}

// ===================== Wrappers públicos =====================

async function restriccionDe(actor: CurrentUser): Promise<string | undefined> {
  const r = await resolverRestriccionAsesor(actor);
  if (r === "none") throw new NotFoundError("El recurso no existe.");
  return r;
}
function actorDe(u: CurrentUser): Actor {
  return { actorUserId: u.id, actorNombre: u.name };
}

export async function crearTicket(input: CrearTicketInput): Promise<{ id: string }> {
  const actor = await requirePermission("tickets.crear");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  return crearTicketCore(prisma, {
    colegioId: input.colegioId,
    acuerdoId: null,
    asunto: input.asunto,
    descripcion: input.descripcion ?? null,
    categoriaId: input.categoriaId,
    prioridadId: input.prioridadId,
    creadoPorUserId: actor.id,
    restrictToAsesorProfileId,
  });
}

export async function tomarTicket(id: string): Promise<void> {
  const actor = await requirePermission("tickets.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await tomarCore(prisma, { id, userId: actor.id, actorNombre: actor.name, restrictToAsesorProfileId });
}
export async function asignarTicket(id: string, asignadoUserId: string): Promise<void> {
  const actor = await requirePermission("tickets.asignar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await asignarCore(prisma, { id, asignadoUserId, ...actorDe(actor), restrictToAsesorProfileId });
}
export async function retirarAsignacionTicket(id: string): Promise<void> {
  const actor = await requirePermission("tickets.asignar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await retirarAsignacionCore(prisma, { id, ...actorDe(actor), restrictToAsesorProfileId });
}
export async function iniciarTicket(id: string): Promise<void> {
  const actor = await requirePermission("tickets.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await iniciarCore(prisma, { id, ...actorDe(actor), restrictToAsesorProfileId });
}
export async function resolverTicket(id: string, nota: string, urlExterna?: string): Promise<void> {
  const actor = await requirePermission("tickets.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await resolverCore(prisma, { id, nota, urlExterna, ...actorDe(actor), restrictToAsesorProfileId });
}
export async function cerrarTicket(id: string): Promise<void> {
  const actor = await requirePermission("tickets.cerrar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await cerrarCore(prisma, { id, ...actorDe(actor), restrictToAsesorProfileId });
}
export async function reabrirTicket(id: string, motivo: string): Promise<void> {
  const actor = await requirePermission("tickets.cerrar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await reabrirCore(prisma, { id, motivo, ...actorDe(actor), restrictToAsesorProfileId });
}
export async function cancelarTicket(id: string): Promise<void> {
  const actor = await requirePermission("tickets.cerrar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await cancelarCore(prisma, { id, ...actorDe(actor), restrictToAsesorProfileId });
}
export async function comentarTicket(id: string, comentario: string): Promise<void> {
  const actor = await requirePermission("tickets.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await comentarCore(prisma, { id, comentario, ...actorDe(actor), restrictToAsesorProfileId });
}
export async function cambiarPrioridadTicket(id: string, prioridadId: string): Promise<void> {
  const actor = await requirePermission("tickets.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await cambiarPrioridadCore(prisma, { id, prioridadId, ...actorDe(actor), restrictToAsesorProfileId });
}
export async function cambiarCategoriaTicket(id: string, categoriaId: string): Promise<void> {
  const actor = await requirePermission("tickets.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await cambiarCategoriaCore(prisma, { id, categoriaId, ...actorDe(actor), restrictToAsesorProfileId });
}

export async function getCatalogosTicket(): Promise<{ categorias: { id: string; nombre: string }[]; prioridades: { id: string; nombre: string }[] }> {
  await requirePermission("tickets.ver");
  const [categorias, prioridades] = await Promise.all([listCategoriasActivas(), listPrioridadesActivas()]);
  return { categorias, prioridades };
}

export async function getUsuariosAsignables(): Promise<{ id: string; name: string }[]> {
  await requirePermission("tickets.asignar");
  // Solo responsables válidos: activos, no eliminados y con rol autorizado para atender tickets.
  return repo.listUsuariosAtienden(prisma);
}

export async function getColegiosParaTicket(): Promise<{ id: string; nombre: string }[]> {
  const actor = await requirePermission("tickets.crear");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const { items } = await colegioRepo.listColegios({ activo: true }, { page: 1, pageSize: 100 }, prisma, { restrictToAsesorProfileId });
  return items.map((i) => ({ id: i.id, nombre: i.nombre }));
}

export async function getTicketDetail(id: string): Promise<TicketDetail> {
  const actor = await requirePermission("tickets.ver");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const ticket = await repo.getById(id, prisma, { restrictToAsesorProfileId });
  if (!ticket) throw new NotFoundError("El ticket no existe.");
  return ticket;
}

export async function listTickets(input: { filters: repo.TicketListFilters; pagination: PaginationInput }): Promise<PaginatedResult<TicketListItem>> {
  const actor = await requirePermission("tickets.ver");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const pagination = normalizePagination(input.pagination);
  const { items, total } = await repo.list(input.filters, pagination, prisma, { restrictToAsesorProfileId });
  return buildPaginatedResult(items, total, pagination);
}
