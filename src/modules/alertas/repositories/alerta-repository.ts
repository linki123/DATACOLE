import { prisma } from "@/lib/prisma";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import type { DbClient } from "@/lib/db";
import type { PaginationParams } from "@/lib/pagination";
import { enlaceDeAlerta, type TipoAlerta } from "@/modules/alertas/tipos";

export type Severidad = "INFO" | "ADVERTENCIA" | "CRITICA";
export type EstadoPersonalAlerta = "NO_LEIDA" | "LEIDA" | "DESCARTADA";

export type CondicionAlerta = {
  tipo: TipoAlerta;
  dedupeKey: string;
  entidadTipo: string;
  entidadId: string;
  colegioId: string | null;
  severidad: Severidad;
  titulo: string;
  descripcion: string;
  fechaRelevante: Date | null;
  metadata: Record<string, unknown> | null;
  responsableUserId: string | null;
};

export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

// ---------- Reglas ----------
export type ReglaRow = { tipo: TipoAlerta; activa: boolean; anticipacionHoras: number | null; severidad: Severidad };
export async function listReglas(db: DbClient = prisma): Promise<ReglaRow[]> {
  return db.reglaAlerta.findMany({ select: { tipo: true, activa: true, anticipacionHoras: true, severidad: true }, orderBy: { orden: "asc" } });
}

export type ReglaConfigRow = { id: string; tipo: TipoAlerta; activa: boolean; anticipacionHoras: number | null; severidad: Severidad; orden: number };
export async function listReglasConfig(db: DbClient = prisma): Promise<ReglaConfigRow[]> {
  return db.reglaAlerta.findMany({ select: { id: true, tipo: true, activa: true, anticipacionHoras: true, severidad: true, orden: true }, orderBy: { orden: "asc" } });
}
export async function findReglaPorTipo(tipo: TipoAlerta, db: DbClient = prisma): Promise<{ id: string } | null> {
  return db.reglaAlerta.findUnique({ where: { tipo }, select: { id: true } });
}
export async function updateReglaPorTipo(
  db: DbClient,
  tipo: TipoAlerta,
  data: { activa: boolean; anticipacionHoras: number | null; severidad: Severidad; orden: number },
): Promise<void> {
  await db.reglaAlerta.update({ where: { tipo }, data });
}

// ---------- Alerta (upsert idempotente por dedupeKey) ----------
export type AccionAlerta = "CREADA" | "REACTIVADA" | "EXISTENTE";

function alertaData(c: CondicionAlerta) {
  return {
    tipo: c.tipo,
    entidadTipo: c.entidadTipo,
    entidadId: c.entidadId,
    colegioId: c.colegioId,
    severidad: c.severidad,
    titulo: c.titulo,
    descripcion: c.descripcion,
    fechaRelevante: c.fechaRelevante,
    metadata: (c.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
  };
}

/** Crea, reactiva (si estaba RESUELTA) o refresca la alerta. Create fuera de transacción → P2002 no aborta nada. */
export async function ensureAlerta(db: DbClient, c: CondicionAlerta): Promise<{ id: string; accion: AccionAlerta }> {
  const found = await db.alerta.findUnique({ where: { dedupeKey: c.dedupeKey }, select: { id: true, estado: true } });
  if (found) {
    if (found.estado === "RESUELTA") {
      await db.alerta.update({ where: { id: found.id }, data: { ...alertaData(c), estado: "ACTIVA", resolvedAt: null, deletedAt: null, detectadaEn: new Date() } });
      return { id: found.id, accion: "REACTIVADA" };
    }
    await db.alerta.update({ where: { id: found.id }, data: alertaData(c) });
    return { id: found.id, accion: "EXISTENTE" };
  }
  try {
    const created = await db.alerta.create({ data: { dedupeKey: c.dedupeKey, estado: "ACTIVA", ...alertaData(c) }, select: { id: true } });
    return { id: created.id, accion: "CREADA" };
  } catch (error) {
    if (isUniqueViolation(error)) {
      const again = await db.alerta.findUniqueOrThrow({ where: { dedupeKey: c.dedupeKey }, select: { id: true } });
      return { id: again.id, accion: "EXISTENTE" };
    }
    throw error;
  }
}

/** Resuelve las alertas ACTIVA de un tipo cuya condición ya no aparece (dedupeKey ausente). */
export async function resolverObsoletas(db: DbClient, tipo: TipoAlerta, dedupeKeysVigentes: string[]): Promise<{ ids: string[] }> {
  const obsoletas = await db.alerta.findMany({
    where: { tipo, estado: "ACTIVA", deletedAt: null, dedupeKey: { notIn: dedupeKeysVigentes } },
    select: { id: true },
  });
  if (obsoletas.length === 0) return { ids: [] };
  const ids = obsoletas.map((a) => a.id);
  await db.alerta.updateMany({ where: { id: { in: ids } }, data: { estado: "RESUELTA", resolvedAt: new Date() } });
  return { ids };
}

// ---------- Destinatarios ----------
export async function listSuperAdminUserIds(db: DbClient = prisma): Promise<string[]> {
  const rows = await db.user.findMany({
    where: { isActive: true, deletedAt: null, role: { permissions: { some: { permission: { code: "configuracion.gestionar" } } } } },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

export async function listAsesorUserIdsDeColegio(db: DbClient, colegioId: string): Promise<string[]> {
  const rows = await db.asignacionColegio.findMany({
    where: { colegioId, activo: true, deletedAt: null, asesorProfile: { deletedAt: null, user: { isActive: true, deletedAt: null } } },
    select: { asesorProfile: { select: { userId: true } } },
  });
  return rows.map((r) => r.asesorProfile.userId);
}

export async function findUsuarioActivo(db: DbClient, id: string): Promise<boolean> {
  return Boolean(await db.user.findFirst({ where: { id, isActive: true, deletedAt: null }, select: { id: true } }));
}

/** Sincroniza destinatarios: agrega/reactiva los vigentes y retira los que ya no aplican (conserva historial). */
export async function reconciliarDestinatarios(db: PrismaClient, alertaId: string, targetIds: string[]): Promise<void> {
  await db.$transaction(async (tx) => {
    const current = await tx.alertaDestinatario.findMany({ where: { alertaId }, select: { id: true, userId: true, activo: true } });
    const byUser = new Map(current.map((d) => [d.userId, d]));
    const target = new Set(targetIds);
    // Nuevos: createMany con skipDuplicates (tolera carreras: ON CONFLICT DO NOTHING, no aborta la tx).
    const nuevos = targetIds.filter((uid) => !byUser.has(uid)).map((userId) => ({ alertaId, userId }));
    if (nuevos.length) await tx.alertaDestinatario.createMany({ data: nuevos, skipDuplicates: true });
    // Reactivar retirados que vuelven a ser destinatarios (conserva su historial de lectura).
    const reactivar = current.filter((d) => target.has(d.userId) && !d.activo).map((d) => d.id);
    if (reactivar.length) await tx.alertaDestinatario.updateMany({ where: { id: { in: reactivar } }, data: { activo: true, retiradoEn: null } });
    // Retirar los que ya no aplican (sin borrar historial).
    const retirar = current.filter((d) => d.activo && !target.has(d.userId)).map((d) => d.id);
    if (retirar.length) await tx.alertaDestinatario.updateMany({ where: { id: { in: retirar } }, data: { activo: false, retiradoEn: new Date() } });
  }, { timeout: 10_000, maxWait: 5_000 });
}

// ---------- Lectura del centro de notificaciones ----------
export async function contarNoLeidas(userId: string, db: DbClient = prisma): Promise<number> {
  return db.alertaDestinatario.count({
    where: { userId, activo: true, estadoPersonal: "NO_LEIDA", alerta: { estado: "ACTIVA", deletedAt: null } },
  });
}

export type AlertaUsuarioItem = {
  destinatarioId: string;
  alertaId: string;
  tipo: TipoAlerta;
  severidad: Severidad;
  titulo: string;
  descripcion: string;
  estadoAlerta: "ACTIVA" | "RESUELTA";
  estadoPersonal: EstadoPersonalAlerta;
  detectadaEn: Date;
  fechaRelevante: Date | null;
  enlace: string | null;
};

export type AlertaFiltros = { estadoPersonal?: EstadoPersonalAlerta; tipo?: TipoAlerta; severidad?: Severidad };

export async function listAlertasUsuario(
  userId: string,
  filtros: AlertaFiltros,
  pagination: PaginationParams,
  db: DbClient = prisma,
): Promise<{ items: AlertaUsuarioItem[]; total: number }> {
  const where = {
    userId,
    activo: true,
    ...(filtros.estadoPersonal ? { estadoPersonal: filtros.estadoPersonal } : {}),
    alerta: {
      deletedAt: null,
      ...(filtros.tipo ? { tipo: filtros.tipo } : {}),
      ...(filtros.severidad ? { severidad: filtros.severidad } : {}),
    },
  };
  const [rows, total] = await Promise.all([
    db.alertaDestinatario.findMany({
      where,
      select: {
        id: true,
        estadoPersonal: true,
        alerta: {
          select: { id: true, tipo: true, severidad: true, titulo: true, descripcion: true, estado: true, detectadaEn: true, fechaRelevante: true, entidadTipo: true, entidadId: true, colegioId: true, metadata: true },
        },
      },
      orderBy: { alerta: { detectadaEn: "desc" } },
      skip: (pagination.page - 1) * pagination.pageSize,
      take: pagination.pageSize,
    }),
    db.alertaDestinatario.count({ where }),
  ]);
  const items = rows.map((r): AlertaUsuarioItem => ({
    destinatarioId: r.id,
    alertaId: r.alerta.id,
    tipo: r.alerta.tipo,
    severidad: r.alerta.severidad,
    titulo: r.alerta.titulo,
    descripcion: r.alerta.descripcion,
    estadoAlerta: r.alerta.estado,
    estadoPersonal: r.estadoPersonal,
    detectadaEn: r.alerta.detectadaEn,
    fechaRelevante: r.alerta.fechaRelevante,
    enlace: enlaceDeAlerta({ entidadTipo: r.alerta.entidadTipo, entidadId: r.alerta.entidadId, colegioId: r.alerta.colegioId, metadata: r.alerta.metadata as { reunionId?: string; planId?: string } | null }),
  }));
  return { items, total };
}

// ---------- Acciones personales (condicionales, solo filas del usuario) ----------
export async function marcarLeida(db: DbClient, alertaId: string, userId: string): Promise<number> {
  const r = await db.alertaDestinatario.updateMany({ where: { alertaId, userId, activo: true, estadoPersonal: "NO_LEIDA" }, data: { estadoPersonal: "LEIDA", leidaEn: new Date() } });
  return r.count;
}
export async function descartar(db: DbClient, alertaId: string, userId: string): Promise<number> {
  const r = await db.alertaDestinatario.updateMany({ where: { alertaId, userId, activo: true, estadoPersonal: { not: "DESCARTADA" } }, data: { estadoPersonal: "DESCARTADA" } });
  return r.count;
}
export async function marcarTodasLeidas(db: DbClient, userId: string): Promise<number> {
  const r = await db.alertaDestinatario.updateMany({ where: { userId, activo: true, estadoPersonal: "NO_LEIDA" }, data: { estadoPersonal: "LEIDA", leidaEn: new Date() } });
  return r.count;
}
