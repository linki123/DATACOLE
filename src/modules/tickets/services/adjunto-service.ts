import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/rbac";
import { getStorageProvider } from "@/lib/storage";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { resolverRestriccionAsesor } from "@/modules/asesores/isolation";
import { esTerminal } from "@/modules/tickets/estados";
import { subirEvidenciaCore, type ArchivoEntrada } from "@/modules/evidencias/upload-core";
import * as repo from "@/modules/tickets/repositories/ticket-repository";

async function restriccionDe(actor: CurrentUser): Promise<string | undefined> {
  const r = await resolverRestriccionAsesor(actor);
  if (r === "none") throw new NotFoundError("El recurso no existe.");
  return r;
}

/** Sube un adjunto de ticket reutilizando el StorageProvider + compensación de la Fase 5. */
export async function subirAdjuntoTicket(input: { ticketId: string; file: ArchivoEntrada }): Promise<{ id: string }> {
  const actor = await requirePermission("tickets.gestionar");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const ticket = await repo.getEstado(input.ticketId, prisma, { restrictToAsesorProfileId });
  if (!ticket) throw new NotFoundError("El ticket no existe.");
  // Solo lectura en RESUELTO/CERRADO/CANCELADO: no se adjuntan archivos.
  if (esTerminal(ticket.estado) || ticket.estado === "RESUELTO") throw new ConflictError("No se pueden adjuntar archivos a un ticket resuelto o cerrado.");

  return subirEvidenciaCore(
    getStorageProvider(),
    (data) =>
      prisma.$transaction(async (tx) => {
        const adjunto = await repo.createAdjuntoArchivo(tx, {
          ticketId: input.ticketId,
          nombre: data.nombre,
          tipoMime: data.tipoMime,
          tamanoBytes: data.tamanoBytes,
          storageKey: data.storageKey,
          subidoPorUserId: actor.id,
          subidoPorNombre: actor.name,
        });
        await recordAudit(tx, { actorUserId: actor.id, action: "INSERT", entity: "TicketAdjunto", entityId: adjunto.id, after: { ticketId: input.ticketId, nombre: data.nombre, tipoMime: data.tipoMime, tamanoBytes: data.tamanoBytes } });
        return adjunto;
      }),
    input.file,
  );
}

export async function descargarAdjuntoTicket(id: string): Promise<{ nombre: string; tipoMime: string; buffer: Buffer }> {
  const actor = await requirePermission("tickets.ver");
  const restrictToAsesorProfileId = await restriccionDe(actor);
  const adjunto = await repo.getAdjunto(id);
  if (!adjunto || adjunto.deletedAt || !adjunto.storageKey) throw new NotFoundError("El adjunto no existe.");
  const ticket = await repo.getEstado(adjunto.ticketId, prisma, { restrictToAsesorProfileId });
  if (!ticket) throw new NotFoundError("El adjunto no existe.");
  const buffer = await getStorageProvider().get(adjunto.storageKey);
  return { nombre: adjunto.nombre, tipoMime: adjunto.tipoMime ?? "application/octet-stream", buffer };
}
