import { prisma } from "@/lib/prisma";
import { requirePermission, requireUser } from "@/lib/permissions";
import { buildPaginatedResult, normalizePagination, type PaginatedResult, type PaginationInput } from "@/lib/pagination";
import * as repo from "@/modules/alertas/repositories/alerta-repository";

/**
 * Lecturas y acciones personales del centro de notificaciones. La autorización
 * exige `notificaciones.ver`; las acciones operan EXCLUSIVAMENTE sobre filas de
 * `AlertaDestinatario` del usuario autenticado (consultas/actualizaciones
 * condicionales por `userId`). Datos sensibles al tiempo → render dinámico +
 * `revalidatePath` tras cada acción (sin cachear métricas dependientes de `now()`).
 */
export async function contarNoLeidas(): Promise<number> {
  const actor = await requireUser();
  return repo.contarNoLeidas(actor.id, prisma);
}

export async function getCentroAlertas(input: {
  filtros: repo.AlertaFiltros;
  pagination: PaginationInput;
}): Promise<PaginatedResult<repo.AlertaUsuarioItem>> {
  const actor = await requirePermission("notificaciones.ver");
  const pagination = normalizePagination(input.pagination);
  const { items, total } = await repo.listAlertasUsuario(actor.id, input.filtros, pagination, prisma);
  return buildPaginatedResult(items, total, pagination);
}

export async function marcarLeida(alertaId: string): Promise<void> {
  const actor = await requirePermission("notificaciones.ver");
  await repo.marcarLeida(prisma, alertaId, actor.id);
}

export async function descartarAlerta(alertaId: string): Promise<void> {
  const actor = await requirePermission("notificaciones.ver");
  await repo.descartar(prisma, alertaId, actor.id);
}

export async function marcarTodasLeidas(): Promise<number> {
  const actor = await requirePermission("notificaciones.ver");
  return repo.marcarTodasLeidas(prisma, actor.id);
}
