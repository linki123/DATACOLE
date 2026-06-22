import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import type { DbClient } from "@/lib/db";
import type { PaginationParams } from "@/lib/pagination";
import { calcularObjetivoSla, evaluarTicketSla, type PoliticaAplicable, type SlaSnapshot } from "@/modules/tickets/sla";
import type { EstadoTicket } from "@/modules/tickets/estados";
import type { TicketDetail, TicketListItem } from "@/modules/tickets/types";

type Restrict = { restrictToAsesorProfileId?: string };
const ABIERTOS: EstadoTicket[] = ["ABIERTO", "ASIGNADO", "EN_PROGRESO"];
// Ventana por defecto para el filtro "próximo a vencer" (la insignia exacta usa el snapshot).
const PROXIMO_HORAS = 4;

function colegioIsolation(opts?: Restrict) {
  return opts?.restrictToAsesorProfileId
    ? { colegio: { asignaciones: { some: { asesorProfileId: opts.restrictToAsesorProfileId, activo: true, deletedAt: null } } } }
    : {};
}

export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

// ---------- Finders de catálogo / usuario / acuerdo ----------
export async function findCategoriaActiva(id: string, db: DbClient = prisma) {
  return db.categoriaTicket.findFirst({ where: { id, activo: true, deletedAt: null }, select: { id: true } });
}
export async function findCategoriaByCode(code: string, db: DbClient = prisma) {
  return db.categoriaTicket.findFirst({ where: { code, activo: true, deletedAt: null }, select: { id: true } });
}
export async function findPrioridadActiva(id: string, db: DbClient = prisma) {
  return db.prioridad.findFirst({ where: { id, activo: true, deletedAt: null }, select: { id: true } });
}
export async function findPrioridadByCode(code: string, db: DbClient = prisma) {
  return db.prioridad.findFirst({ where: { code, activo: true, deletedAt: null }, select: { id: true } });
}
export async function findUsuarioActivo(id: string, db: DbClient = prisma) {
  return db.user.findFirst({ where: { id, isActive: true, deletedAt: null }, select: { id: true, name: true } });
}
export async function listUsuariosActivos(db: DbClient = prisma): Promise<{ id: string; name: string }[]> {
  return db.user.findMany({ where: { isActive: true, deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } });
}
/** Filtro: usuarios cuyo rol está autorizado a atender tickets (tiene `tickets.gestionar`). */
const ROL_ATIENDE_TICKETS = { role: { permissions: { some: { permission: { code: "tickets.gestionar" } } } } } as const;
/** Usuario asignable: activo, no eliminado y con rol autorizado para atender tickets. */
export async function findUsuarioAsignable(id: string, db: DbClient = prisma) {
  return db.user.findFirst({ where: { id, isActive: true, deletedAt: null, ...ROL_ATIENDE_TICKETS }, select: { id: true, name: true } });
}
/** Responsables válidos para el selector (jefatura): activos, no eliminados y autorizados. */
export async function listUsuariosAtienden(db: DbClient = prisma): Promise<{ id: string; name: string }[]> {
  return db.user.findMany({ where: { isActive: true, deletedAt: null, ...ROL_ATIENDE_TICKETS }, select: { id: true, name: true }, orderBy: { name: "asc" } });
}
export async function listSlaPoliciesActivas(db: DbClient = prisma): Promise<PoliticaAplicable[]> {
  return db.slaPolicy.findMany({
    where: { activo: true, deletedAt: null },
    select: { id: true, code: true, nombre: true, categoriaId: true, prioridadId: true, resolucionHoras: true, primeraRespuestaHoras: true, proximoAVencerHoras: true },
  });
}
export async function findTicketByAcuerdo(acuerdoId: string, db: DbClient = prisma): Promise<{ id: string } | null> {
  return db.ticket.findFirst({ where: { acuerdoId, deletedAt: null }, select: { id: true } });
}

// ---------- Creación ----------
export type TicketCreateData = {
  colegioId: string;
  acuerdoId: string | null;
  creadoPorUserId: string | null;
  asignadoUserId: string | null;
  categoriaId: string;
  prioridadId: string;
  slaPolicyId: string;
  asunto: string;
  descripcion: string | null;
  fechaLimite: Date;
  fechaLimitePrimeraRespuesta: Date | null;
  slaSnapshot: SlaSnapshot;
};

export async function create(db: DbClient, data: TicketCreateData): Promise<{ id: string }> {
  return db.ticket.create({
    data: { ...data, slaSnapshot: data.slaSnapshot as unknown as Prisma.InputJsonValue },
    select: { id: true },
  });
}

// ---------- Eventos (append-only) ----------
export async function registrarEvento(
  db: DbClient,
  data: {
    ticketId: string;
    autorUserId: string | null;
    autorNombre: string | null;
    tipo: "COMENTARIO" | "CAMBIO_ESTADO" | "ASIGNACION" | "CAMBIO_PRIORIDAD" | "CAMBIO_CATEGORIA" | "PRIMERA_RESPUESTA" | "RESOLUCION" | "CIERRE" | "REAPERTURA" | "CANCELACION";
    comentario?: string | null;
    antes?: Record<string, unknown> | null;
    despues?: Record<string, unknown> | null;
  },
): Promise<void> {
  await db.ticketEvento.create({
    data: {
      ticketId: data.ticketId,
      autorUserId: data.autorUserId,
      autorNombre: data.autorNombre,
      tipo: data.tipo,
      comentario: data.comentario ?? null,
      snapshotAntes: (data.antes ?? undefined) as Prisma.InputJsonValue | undefined,
      snapshotDespues: (data.despues ?? undefined) as Prisma.InputJsonValue | undefined,
    },
  });
}

// ---------- Acceso / estado ----------
export async function getEstado(
  id: string,
  db: DbClient = prisma,
  opts?: Restrict,
): Promise<{ id: string; colegioId: string; estado: EstadoTicket; asignadoUserId: string | null; fechaPrimeraRespuesta: Date | null } | null> {
  return db.ticket.findFirst({
    where: { id, deletedAt: null, ...colegioIsolation(opts) },
    select: { id: true, colegioId: true, estado: true, asignadoUserId: true, fechaPrimeraRespuesta: true },
  });
}

// ---------- Transiciones condicionales (devuelven filas afectadas) ----------
export async function asignarDesdeAbierto(db: DbClient, id: string, asignadoUserId: string, ahora: Date): Promise<number> {
  const r = await db.ticket.updateMany({ where: { id, estado: "ABIERTO", deletedAt: null }, data: { estado: "ASIGNADO", asignadoUserId, fechaAsignacion: ahora } });
  return r.count;
}
export async function reasignar(db: DbClient, id: string, asignadoUserId: string): Promise<number> {
  const r = await db.ticket.updateMany({ where: { id, estado: { in: ["ASIGNADO", "EN_PROGRESO"] }, deletedAt: null }, data: { asignadoUserId } });
  return r.count;
}
/** Autoasignación segura ante concurrencia: solo gana si está ABIERTO y SIN responsable. */
export async function tomarSiDisponible(db: DbClient, id: string, asignadoUserId: string, ahora: Date): Promise<number> {
  const r = await db.ticket.updateMany({
    where: { id, estado: "ABIERTO", asignadoUserId: null, deletedAt: null },
    data: { estado: "ASIGNADO", asignadoUserId, fechaAsignacion: ahora },
  });
  return r.count;
}
/** Retira el responsable (jefatura): vuelve a ABIERTO y limpia la fecha de asignación. */
export async function retirarAsignacion(db: DbClient, id: string): Promise<number> {
  const r = await db.ticket.updateMany({
    where: { id, estado: { in: ["ASIGNADO", "EN_PROGRESO"] }, deletedAt: null },
    data: { estado: "ABIERTO", asignadoUserId: null, fechaAsignacion: null },
  });
  return r.count;
}
export async function iniciar(db: DbClient, id: string): Promise<number> {
  const r = await db.ticket.updateMany({ where: { id, estado: "ASIGNADO", deletedAt: null }, data: { estado: "EN_PROGRESO" } });
  return r.count;
}
export async function resolver(db: DbClient, id: string, resueltoPorUserId: string | null, ahora: Date): Promise<number> {
  const r = await db.ticket.updateMany({ where: { id, estado: "EN_PROGRESO", deletedAt: null }, data: { estado: "RESUELTO", fechaResolucion: ahora, resueltoPorUserId } });
  return r.count;
}
export async function cerrar(db: DbClient, id: string, cerradoPorUserId: string | null, ahora: Date): Promise<number> {
  const r = await db.ticket.updateMany({ where: { id, estado: "RESUELTO", deletedAt: null }, data: { estado: "CERRADO", fechaCierre: ahora, cerradoPorUserId } });
  return r.count;
}
export async function reabrir(db: DbClient, id: string): Promise<number> {
  const r = await db.ticket.updateMany({ where: { id, estado: "RESUELTO", deletedAt: null }, data: { estado: "EN_PROGRESO", fechaResolucion: null, resueltoPorUserId: null } });
  return r.count;
}
export async function cancelar(db: DbClient, id: string, ahora: Date): Promise<number> {
  const r = await db.ticket.updateMany({ where: { id, estado: { in: ABIERTOS }, deletedAt: null }, data: { estado: "CANCELADO", fechaCancelacion: ahora } });
  return r.count;
}
/** Escritura condicional: solo la primera respuesta concurrente fija la fecha. */
export async function registrarPrimeraRespuesta(db: DbClient, id: string, ahora: Date): Promise<number> {
  const r = await db.ticket.updateMany({ where: { id, fechaPrimeraRespuesta: null, deletedAt: null }, data: { fechaPrimeraRespuesta: ahora } });
  return r.count;
}
export async function setPrioridad(db: DbClient, id: string, prioridadId: string): Promise<void> {
  await db.ticket.update({ where: { id }, data: { prioridadId } });
}
export async function setCategoria(db: DbClient, id: string, categoriaId: string): Promise<void> {
  await db.ticket.update({ where: { id }, data: { categoriaId } });
}

// ---------- Adjuntos ----------
export async function createAdjuntoArchivo(
  db: DbClient,
  data: { ticketId: string; nombre: string; tipoMime: string; tamanoBytes: number; storageKey: string; subidoPorUserId: string | null; subidoPorNombre: string | null },
): Promise<{ id: string }> {
  return db.ticketAdjunto.create({ data: { ...data, tipo: "ARCHIVO" }, select: { id: true } });
}

export async function getAdjunto(
  id: string,
  db: DbClient = prisma,
): Promise<{ id: string; ticketId: string; storageKey: string | null; tipoMime: string | null; nombre: string; deletedAt: Date | null } | null> {
  return db.ticketAdjunto.findUnique({ where: { id }, select: { id: true, ticketId: true, storageKey: true, tipoMime: true, nombre: true, deletedAt: true } });
}

// ---------- Lecturas para UI ----------
function slaFilterWhere(sla: NonNullable<TicketListFilters["sla"]>, ahora: Date) {
  const limiteProximo = new Date(ahora.getTime() + PROXIMO_HORAS * 3_600_000);
  switch (sla) {
    case "VENCIDO":
      return { estado: { in: ABIERTOS }, fechaResolucion: null, fechaLimite: { lt: ahora } };
    case "PROXIMO_A_VENCER":
      return { estado: { in: ABIERTOS }, fechaResolucion: null, fechaLimite: { gte: ahora, lte: limiteProximo } };
    case "EN_PLAZO":
      return { estado: { in: ABIERTOS }, fechaResolucion: null, fechaLimite: { gt: limiteProximo } };
    default:
      return {};
  }
}

export type TicketListFilters = {
  search?: string;
  estado?: EstadoTicket;
  prioridadId?: string;
  categoriaId?: string;
  asignadoUserId?: string;
  sinAsignar?: boolean;
  colegioId?: string;
  sla?: "VENCIDO" | "PROXIMO_A_VENCER" | "EN_PLAZO";
};

export async function list(
  filters: TicketListFilters,
  pagination: PaginationParams,
  db: DbClient = prisma,
  opts?: Restrict,
): Promise<{ items: TicketListItem[]; total: number }> {
  const ahora = new Date();
  const where = {
    deletedAt: null,
    ...colegioIsolation(opts),
    ...(filters.colegioId ? { colegioId: filters.colegioId } : {}),
    ...(filters.estado ? { estado: filters.estado } : {}),
    ...(filters.prioridadId ? { prioridadId: filters.prioridadId } : {}),
    ...(filters.categoriaId ? { categoriaId: filters.categoriaId } : {}),
    ...(filters.sinAsignar ? { asignadoUserId: null } : filters.asignadoUserId ? { asignadoUserId: filters.asignadoUserId } : {}),
    ...(filters.search ? { asunto: { contains: filters.search, mode: "insensitive" as const } } : {}),
    ...(filters.sla ? slaFilterWhere(filters.sla, ahora) : {}),
  };
  const [rows, total] = await Promise.all([
    db.ticket.findMany({
      where,
      select: {
        id: true,
        asunto: true,
        estado: true,
        colegioId: true,
        fechaLimite: true,
        fechaResolucion: true,
        createdAt: true,
        slaSnapshot: true,
        colegio: { select: { nombre: true } },
        categoria: { select: { nombre: true } },
        prioridad: { select: { nombre: true } },
        asignado: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (pagination.page - 1) * pagination.pageSize,
      take: pagination.pageSize,
    }),
    db.ticket.count({ where }),
  ]);

  const items: TicketListItem[] = rows.map((r) => {
    const snap = r.slaSnapshot as unknown as SlaSnapshot;
    const sla = calcularObjetivoSla({
      fechaBase: new Date(snap.fechaBaseISO),
      objetivoHoras: snap.resolucionHoras,
      proximoAVencerHoras: snap.proximoAVencerHoras,
      fechaCumplida: r.fechaResolucion,
      ahora,
      cancelado: r.estado === "CANCELADO",
    });
    return {
      id: r.id,
      asunto: r.asunto,
      estado: r.estado,
      colegioId: r.colegioId,
      colegioNombre: r.colegio.nombre,
      categoriaNombre: r.categoria?.nombre ?? null,
      prioridadNombre: r.prioridad?.nombre ?? null,
      asignadoNombre: r.asignado?.name ?? null,
      fechaLimite: r.fechaLimite,
      fechaResolucion: r.fechaResolucion,
      createdAt: r.createdAt,
      slaResolucion: sla.estado,
    };
  });
  return { items, total };
}

export async function getById(id: string, db: DbClient = prisma, opts?: Restrict): Promise<TicketDetail | null> {
  const t = await db.ticket.findFirst({
    where: { id, deletedAt: null, ...colegioIsolation(opts) },
    select: {
      id: true,
      colegioId: true,
      acuerdoId: true,
      asunto: true,
      descripcion: true,
      estado: true,
      categoriaId: true,
      prioridadId: true,
      asignadoUserId: true,
      fechaAsignacion: true,
      fechaPrimeraRespuesta: true,
      fechaResolucion: true,
      fechaCierre: true,
      fechaCancelacion: true,
      fechaLimite: true,
      fechaLimitePrimeraRespuesta: true,
      slaSnapshot: true,
      createdAt: true,
      colegio: { select: { nombre: true } },
      categoria: { select: { nombre: true } },
      prioridad: { select: { nombre: true } },
      asignado: { select: { name: true } },
      creadoPor: { select: { name: true } },
      resueltoPor: { select: { name: true } },
      cerradoPor: { select: { name: true } },
      eventos: { orderBy: { createdAt: "desc" }, select: { id: true, tipo: true, autorNombre: true, comentario: true, createdAt: true } },
      adjuntos: { where: { deletedAt: null }, orderBy: { createdAt: "desc" }, select: { id: true, tipo: true, nombre: true, tipoMime: true, urlExterna: true, createdAt: true } },
    },
  });
  if (!t) return null;
  const snapshot = t.slaSnapshot as unknown as SlaSnapshot;
  const sla = evaluarTicketSla({
    snapshot,
    fechaPrimeraRespuesta: t.fechaPrimeraRespuesta,
    fechaResolucion: t.fechaResolucion,
    cancelado: t.estado === "CANCELADO",
    ahora: new Date(),
  });
  return {
    id: t.id,
    colegioId: t.colegioId,
    colegioNombre: t.colegio.nombre,
    acuerdoId: t.acuerdoId,
    asunto: t.asunto,
    descripcion: t.descripcion,
    estado: t.estado,
    categoriaId: t.categoriaId,
    categoriaNombre: t.categoria?.nombre ?? null,
    prioridadId: t.prioridadId,
    prioridadNombre: t.prioridad?.nombre ?? null,
    asignadoUserId: t.asignadoUserId,
    asignadoNombre: t.asignado?.name ?? null,
    creadoPorNombre: t.creadoPor?.name ?? null,
    resueltoPorNombre: t.resueltoPor?.name ?? null,
    cerradoPorNombre: t.cerradoPor?.name ?? null,
    fechaAsignacion: t.fechaAsignacion,
    fechaPrimeraRespuesta: t.fechaPrimeraRespuesta,
    fechaResolucion: t.fechaResolucion,
    fechaCierre: t.fechaCierre,
    fechaCancelacion: t.fechaCancelacion,
    fechaLimite: t.fechaLimite,
    fechaLimitePrimeraRespuesta: t.fechaLimitePrimeraRespuesta,
    snapshot,
    sla,
    createdAt: t.createdAt,
    eventos: t.eventos,
    adjuntos: t.adjuntos,
  };
}
