import { prisma } from "@/lib/prisma";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/rbac";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { resolverRestriccionAsesor } from "@/modules/asesores/isolation";
import { findColegioAccesible } from "@/modules/colegios/access";
import { findTipoContactoById, listTiposContactoActivos } from "@/modules/configuracion/repositories/crm-config-repository";
import * as repo from "@/modules/contactos/repositories/contacto-repository";
import type { ContactoInput } from "@/modules/contactos/schemas/contacto-schema";
import type { ContactoListItem } from "@/modules/contactos/types";

const TX_OPTS = { timeout: 10_000, maxWait: 5_000 } as const;
type Restrict = { restrictToAsesorProfileId?: string };

function toData(input: ContactoInput): repo.ContactoWriteData {
  return {
    nombres: input.nombres,
    apellidos: input.apellidos,
    cargo: input.cargo ?? null,
    telefono: input.telefono ?? null,
    email: input.email ?? null,
    tipoContactoId: input.tipoContactoId ?? null,
    esPrincipal: input.esPrincipal,
    observaciones: input.observaciones ?? null,
    activo: input.activo,
  };
}

const PRINCIPAL_MSG = "Ya existe un contacto principal activo para este colegio. Desmárcalo antes de designar otro.";

function mapP2002(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    throw new ConflictError(PRINCIPAL_MSG);
  }
  throw error;
}

// ===================== Núcleos (sin auth) =====================

export async function crearContactoCore(
  client: PrismaClient,
  input: { colegioId: string; data: ContactoInput; actorUserId: string | null } & Restrict,
): Promise<{ id: string }> {
  const colegio = await findColegioAccesible(input.colegioId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("El colegio no existe.");
  if (input.data.tipoContactoId && !(await findTipoContactoById(input.data.tipoContactoId, client))) {
    throw new ValidationError("El tipo de contacto seleccionado no existe.");
  }
  const data = toData(input.data);
  try {
    return await client.$transaction(async (tx) => {
      // No se desmarca automáticamente el principal: si ya hay uno activo, el índice
      // único parcial provoca un conflicto explícito (reasignar = desmarcar primero).
      const created = await repo.create(tx, input.colegioId, data);
      await recordAudit(tx, {
        actorUserId: input.actorUserId,
        action: "INSERT",
        entity: "Contacto",
        entityId: created.id,
        after: { colegioId: input.colegioId, nombres: data.nombres, apellidos: data.apellidos, esPrincipal: data.esPrincipal },
      });
      return created;
    }, TX_OPTS);
  } catch (error) {
    mapP2002(error);
  }
}

export async function actualizarContactoCore(
  client: PrismaClient,
  input: { id: string; data: ContactoInput; actorUserId: string | null } & Restrict,
): Promise<void> {
  const contacto = await repo.getById(input.id, client);
  if (!contacto) throw new NotFoundError("El contacto no existe.");
  const colegio = await findColegioAccesible(contacto.colegioId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("El contacto no existe.");
  if (input.data.tipoContactoId && !(await findTipoContactoById(input.data.tipoContactoId, client))) {
    throw new ValidationError("El tipo de contacto seleccionado no existe.");
  }
  const data = toData(input.data);
  try {
    await client.$transaction(async (tx) => {
      await repo.update(tx, input.id, data);
      await recordAudit(tx, {
        actorUserId: input.actorUserId,
        action: "UPDATE",
        entity: "Contacto",
        entityId: input.id,
        after: { nombres: data.nombres, apellidos: data.apellidos, esPrincipal: data.esPrincipal, activo: data.activo },
      });
    }, TX_OPTS);
  } catch (error) {
    mapP2002(error);
  }
}

export async function eliminarContactoCore(
  client: PrismaClient,
  input: { id: string; actorUserId: string | null } & Restrict,
): Promise<void> {
  const contacto = await repo.getById(input.id, client);
  if (!contacto) throw new NotFoundError("El contacto no existe.");
  const colegio = await findColegioAccesible(contacto.colegioId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("El contacto no existe.");
  await client.$transaction(async (tx) => {
    await repo.softDelete(tx, input.id);
    await recordAudit(tx, { actorUserId: input.actorUserId, action: "SOFT_DELETE", entity: "Contacto", entityId: input.id });
  }, TX_OPTS);
}

// ===================== Wrappers públicos =====================

async function restriccionDe(actor: CurrentUser): Promise<string | undefined> {
  const r = await resolverRestriccionAsesor(actor);
  if (r === "none") throw new NotFoundError("El recurso no existe.");
  return r;
}

export async function listContactos(colegioId: string): Promise<ContactoListItem[]> {
  const actor = await requirePermission("contactos.ver");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const colegio = await findColegioAccesible(colegioId, prisma, { restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("El colegio no existe.");
  return repo.listByColegio(colegioId);
}

/** Datos para la sección de contactos del 360: lista + catálogo de tipos activos. */
export async function getContactosConTipos(
  colegioId: string,
): Promise<{ contactos: ContactoListItem[]; tipos: { id: string; nombre: string }[] }> {
  const actor = await requirePermission("contactos.ver");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const colegio = await findColegioAccesible(colegioId, prisma, { restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("El colegio no existe.");
  const [contactos, tipos] = await Promise.all([repo.listByColegio(colegioId), listTiposContactoActivos()]);
  return { contactos, tipos };
}

export async function crearContacto(colegioId: string, data: ContactoInput): Promise<{ id: string }> {
  const actor = await requirePermission("contactos.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  return crearContactoCore(prisma, { colegioId, data, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function actualizarContacto(id: string, data: ContactoInput): Promise<void> {
  const actor = await requirePermission("contactos.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await actualizarContactoCore(prisma, { id, data, actorUserId: actor.id, restrictToAsesorProfileId });
}

export async function eliminarContacto(id: string): Promise<void> {
  const actor = await requirePermission("contactos.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  await eliminarContactoCore(prisma, { id, actorUserId: actor.id, restrictToAsesorProfileId });
}
