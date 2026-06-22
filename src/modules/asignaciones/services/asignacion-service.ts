import { prisma } from "@/lib/prisma";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { ROLE_ASESOR } from "@/modules/rbac/constants";
import * as asesorRepo from "@/modules/asesores/repositories/asesor-repository";
import * as asignacionRepo from "@/modules/asignaciones/repositories/asignacion-repository";
import * as colegioRepo from "@/modules/colegios/repositories/colegio-repository";
import { nivelCarga } from "@/modules/asignaciones/semaforo";
import { configSemaforoVigente } from "@/modules/configuracion/services/semaforo-config-service";
import type { CargaAsesor, ColegioAsignado } from "@/modules/asignaciones/types";

const TX_OPTS = { timeout: 10_000, maxWait: 5_000 } as const;

/**
 * Núcleo transaccional de asignación (parametrizado por cliente para poder
 * probarse contra la base de pruebas). Aislamiento por defecto Read Committed
 * (predeterminado de PostgreSQL). Orden: validar colegio → bloquear perfil →
 * validar usuario/rol/perfil → contar activas → comprobar colegio libre →
 * insertar → auditar → commit.
 */
/**
 * Cuerpo de la asignación SIN abrir su propia transacción (recibe un cliente
 * transaccional). Permite componer la asignación dentro de otra transacción (p. ej.
 * la importación masiva: crear colegio + plan + asignar asesor de forma atómica).
 * Orden: validar colegio → bloquear perfil → validar usuario/rol/perfil → contar
 * activas → comprobar colegio libre → insertar → auditar.
 */
export async function asignarEnTx(
  tx: Prisma.TransactionClient,
  input: { asesorProfileId: string; colegioId: string; actorUserId: string | null },
): Promise<{ id: string }> {
  // 1. Validar colegio (activo y no eliminado).
  const colegio = await colegioRepo.findAssignableColegioById(tx, input.colegioId);
  if (!colegio) {
    throw new ConflictError("El colegio no existe, está inactivo o fue eliminado.");
  }

  // 2. Bloquear la fila del perfil del asesor (serializa asignaciones al mismo asesor).
  const locked = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "AsesorProfile" WHERE "id" = ${input.asesorProfileId} AND "deletedAt" IS NULL FOR UPDATE
  `;
  if (locked.length === 0) {
    throw new ConflictError("El perfil del asesor no existe o fue eliminado.");
  }

  // 3. Validar usuario, rol y perfil.
  const profile = await asesorRepo.findProfileConRol(input.asesorProfileId, tx);
  if (
    !profile ||
    profile.deletedAt !== null ||
    profile.user.deletedAt !== null ||
    !profile.user.isActive ||
    profile.user.role.code !== ROLE_ASESOR
  ) {
    throw new ConflictError("El destinatario no es un asesor activo válido.");
  }

  // 4. Contar asignaciones activas (límite por maxColegios, no hardcodeado).
  const count = await asesorRepo.countActiveAssignments(input.asesorProfileId, tx);
  if (count >= profile.maxColegios) {
    throw new ConflictError(`El asesor alcanzó su máximo de ${profile.maxColegios} colegios.`);
  }

  // 5. Comprobar que el colegio no tenga ya una asignación activa.
  const activa = await asignacionRepo.findActivaPorColegio(input.colegioId, tx);
  if (activa) {
    throw new ConflictError("El colegio ya tiene una asignación activa.");
  }

  // 6. Insertar.
  const created = await asignacionRepo.createAsignacion(tx, {
    asesorProfileId: input.asesorProfileId,
    colegioId: input.colegioId,
  });

  // 7. Auditar (misma transacción).
  await recordAudit(tx, {
    actorUserId: input.actorUserId,
    action: "INSERT",
    entity: "AsignacionColegio",
    entityId: created.id,
    after: { asesorProfileId: input.asesorProfileId, colegioId: input.colegioId, activo: true },
  });

  return created;
}

export async function assignColegioCore(
  client: PrismaClient,
  input: { asesorProfileId: string; colegioId: string; actorUserId: string | null },
): Promise<{ id: string }> {
  try {
    return await client.$transaction((tx) => asignarEnTx(tx, input), TX_OPTS);
  } catch (error) {
    // El índice único parcial protege contra carreras del lado del colegio.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("El colegio ya tiene una asignación activa.");
    }
    throw error;
  }
}

export async function assignColegio(input: { asesorProfileId: string; colegioId: string }): Promise<void> {
  const actor = await requirePermission("asignaciones.gestionar");
  await assignColegioCore(prisma, { ...input, actorUserId: actor.id });
}

/**
 * Núcleo de desasignación: conserva la fila (historial). Si la asignación ya no
 * está activa, es un no-op seguro y documentado.
 */
export async function unassignColegioCore(
  client: PrismaClient,
  input: { asignacionId: string; actorUserId: string | null },
): Promise<void> {
  await client.$transaction(async (tx) => {
    const asignacion = await asignacionRepo.findById(tx, input.asignacionId);
    if (!asignacion || asignacion.deletedAt !== null) {
      throw new NotFoundError("La asignación no existe.");
    }
    if (!asignacion.activo) {
      return; // no-op seguro: ya estaba desasignada.
    }
    await asignacionRepo.deactivate(tx, input.asignacionId);
    await recordAudit(tx, {
      actorUserId: input.actorUserId,
      action: "UPDATE",
      entity: "AsignacionColegio",
      entityId: input.asignacionId,
      before: { activo: true },
      after: { activo: false },
    });
  }, TX_OPTS);
}

export async function unassignColegio(input: { asignacionId: string }): Promise<void> {
  const actor = await requirePermission("asignaciones.gestionar");
  await unassignColegioCore(prisma, { ...input, actorUserId: actor.id });
}

export const ASESOR_SORT_FIELDS = ["name", "usados"] as const;
export type AsesorSortField = (typeof ASESOR_SORT_FIELDS)[number];

export async function getCargaAsesores(sort?: {
  field: AsesorSortField;
  dir: "asc" | "desc";
}): Promise<CargaAsesor[]> {
  await requirePermission("asesores.ver");
  const [asesores, counts, semaforo] = await Promise.all([
    asesorRepo.listAsesores(),
    asignacionRepo.countActivasAgrupadas(),
    configSemaforoVigente(),
  ]);
  const rows: CargaAsesor[] = asesores.map((a) => {
    const usados = counts.get(a.id) ?? 0;
    return {
      asesorProfileId: a.id,
      userId: a.userId,
      name: a.name,
      username: a.username,
      usados,
      max: a.maxColegios,
      nivel: nivelCarga(usados, a.maxColegios, semaforo.umbralProximoPorcentaje),
    };
  });

  // Orden del lado del servidor (lista acotada); por defecto, por nombre.
  if (sort) {
    const mul = sort.dir === "desc" ? -1 : 1;
    rows.sort((x, y) =>
      sort.field === "usados" ? (x.usados - y.usados) * mul : x.name.localeCompare(y.name) * mul,
    );
  }
  return rows;
}

export async function getAsesorConCarga(asesorProfileId: string): Promise<{
  asesor: { id: string; name: string; username: string; maxColegios: number };
  asignados: ColegioAsignado[];
  usados: number;
  nivel: ReturnType<typeof nivelCarga>;
}> {
  await requirePermission("asesores.ver");
  const asesor = await asesorRepo.findAsesorById(asesorProfileId);
  if (!asesor) {
    throw new NotFoundError("El asesor no existe.");
  }
  const [asignados, semaforo] = await Promise.all([
    asignacionRepo.listActivasPorAsesor(asesorProfileId),
    configSemaforoVigente(),
  ]);
  const usados = asignados.length;
  return {
    asesor: { id: asesor.id, name: asesor.name, username: asesor.username, maxColegios: asesor.maxColegios },
    asignados,
    usados,
    nivel: nivelCarga(usados, asesor.maxColegios, semaforo.umbralProximoPorcentaje),
  };
}

export async function getColegiosAsignables() {
  await requirePermission("asignaciones.gestionar");
  return colegioRepo.listAssignableColegios();
}
