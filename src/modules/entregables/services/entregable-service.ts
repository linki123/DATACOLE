import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/rbac";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { resolverRestriccionAsesor } from "@/modules/asesores/isolation";
import * as repo from "@/modules/entregables/repositories/entregable-repository";
import type { EntregableInput } from "@/modules/entregables/schemas/entregable-schema";
import type { EntregableEstado, EntregableTipo } from "@/generated/prisma/client";

export type EntregableListItem = {
  id: string;
  tipo: EntregableTipo;
  titulo: string;
  descripcion: string | null;
  autorNombre: string | null;
  moduloNombre: string | null;
  colegioNombre: string | null;
  url: string | null;
  evidenciaUrl: string | null;
  estado: EntregableEstado;
  createdAt: Date;
  updatedAt: Date;
  revisiones: number;
};

/** Restricción de asesor: solo gestiona/ve SUS entregables. */
async function restriccion(actor: CurrentUser): Promise<{ soloPropios: boolean }> {
  const r = await resolverRestriccionAsesor(actor);
  return { soloPropios: Boolean(r) }; // asesor con/sin perfil → solo propios
}

export async function listEntregables(filtro?: { tipo?: EntregableTipo }): Promise<EntregableListItem[]> {
  const actor = await requirePermission("entregables.ver");
  const { soloPropios } = await restriccion(actor);
  const rows = await repo.listEntregables(prisma, { tipo: filtro?.tipo, autorUserId: soloPropios ? actor.id : undefined });

  const autorIds = [...new Set(rows.map((r) => r.autorUserId).filter((x): x is string => Boolean(x)))];
  const colegioIds = [...new Set(rows.map((r) => r.colegioId).filter((x): x is string => Boolean(x)))];
  const moduloIds = [...new Set(rows.map((r) => r.moduloId).filter((x): x is string => Boolean(x)))];
  const [autores, colegios, modulos] = await Promise.all([
    autorIds.length ? prisma.user.findMany({ where: { id: { in: autorIds } }, select: { id: true, name: true } }) : Promise.resolve([]),
    colegioIds.length ? prisma.colegio.findMany({ where: { id: { in: colegioIds } }, select: { id: true, nombre: true } }) : Promise.resolve([]),
    moduloIds.length ? prisma.moduloDiagnostico.findMany({ where: { id: { in: moduloIds } }, select: { id: true, nombre: true } }) : Promise.resolve([]),
  ]);
  const nA = new Map(autores.map((a) => [a.id, a.name]));
  const nC = new Map(colegios.map((c) => [c.id, c.nombre]));
  const nM = new Map(modulos.map((m) => [m.id, m.nombre]));

  return rows.map((r) => ({
    id: r.id,
    tipo: r.tipo,
    titulo: r.titulo,
    descripcion: r.descripcion,
    autorNombre: r.autorUserId ? (nA.get(r.autorUserId) ?? null) : null,
    moduloNombre: r.moduloId ? (nM.get(r.moduloId) ?? null) : null,
    colegioNombre: r.colegioId ? (nC.get(r.colegioId) ?? null) : null,
    url: r.url,
    evidenciaUrl: r.evidenciaUrl,
    estado: r.estado,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    revisiones: r._count.revisiones,
  }));
}

function toWrite(input: EntregableInput, autorUserId: string) {
  return {
    tipo: input.tipo,
    titulo: input.titulo,
    descripcion: input.descripcion ?? null,
    autorUserId,
    moduloId: input.moduloId ?? null,
    colegioId: input.colegioId ?? null,
    url: input.url ?? null,
    evidenciaUrl: input.evidenciaUrl ?? null,
    estado: input.estado,
  };
}

export async function crearEntregable(input: EntregableInput): Promise<{ id: string }> {
  const actor = await requirePermission("entregables.gestionar");
  if (input.url && (await repo.findByUrl(input.url))) {
    throw new ConflictError("Ya existe un entregable con ese enlace/archivo.");
  }
  return prisma.$transaction(async (tx) => {
    const created = await repo.createEntregable(tx, toWrite(input, actor.id));
    await recordAudit(tx, { actorUserId: actor.id, action: "INSERT", entity: "Entregable", entityId: created.id, after: { tipo: input.tipo, titulo: input.titulo } });
    return created;
  });
}

const CAMPOS_SIGNIFICATIVOS = ["tipo", "titulo", "descripcion", "url", "evidenciaUrl", "estado", "moduloId", "colegioId"] as const;

export async function actualizarEntregable(id: string, input: EntregableInput): Promise<void> {
  const actor = await requirePermission("entregables.gestionar");
  const { soloPropios } = await restriccion(actor);
  const before = await repo.getEntregableById(id);
  if (!before || (soloPropios && before.autorUserId !== actor.id)) throw new NotFoundError("El entregable no existe.");
  if (input.url && input.url !== before.url && (await repo.findByUrl(input.url))) {
    throw new ConflictError("Ya existe un entregable con ese enlace/archivo.");
  }
  const data = toWrite(input, before.autorUserId ?? actor.id);
  // Solo cuenta como actualización (revisión) si cambió algún campo significativo (§1).
  const cambio = CAMPOS_SIGNIFICATIVOS.some((k) => (before as Record<string, unknown>)[k] !== (data as Record<string, unknown>)[k]);
  await prisma.$transaction(async (tx) => {
    await repo.updateEntregable(tx, id, data);
    if (cambio) await repo.addRevision(tx, id, actor.id, null);
    await recordAudit(tx, { actorUserId: actor.id, action: "UPDATE", entity: "Entregable", entityId: id, after: { actualizado: cambio } });
  });
}

export async function eliminarEntregable(id: string): Promise<void> {
  const actor = await requirePermission("entregables.gestionar");
  const { soloPropios } = await restriccion(actor);
  const before = await repo.getEntregableById(id);
  if (!before || (soloPropios && before.autorUserId !== actor.id)) throw new NotFoundError("El entregable no existe.");
  await prisma.$transaction(async (tx) => {
    await repo.softDeleteEntregable(tx, id);
    await recordAudit(tx, { actorUserId: actor.id, action: "SOFT_DELETE", entity: "Entregable", entityId: id });
  });
}
