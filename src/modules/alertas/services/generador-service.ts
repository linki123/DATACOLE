import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import type { DbClient } from "@/lib/db";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { detectarCondiciones } from "@/modules/alertas/detectores";
import type { TipoAlerta } from "@/modules/alertas/tipos";
import * as repo from "@/modules/alertas/repositories/alerta-repository";

export type ResumenGeneracion = { procesados: number; creados: number; actualizados: number; resueltas: number; errores: number };

async function resolverDestinatarios(db: DbClient, colegioId: string | null, responsableUserId: string | null): Promise<string[]> {
  const ids = new Set<string>();
  for (const id of await repo.listSuperAdminUserIds(db)) ids.add(id);
  if (colegioId) for (const id of await repo.listAsesorUserIdsDeColegio(db, colegioId)) ids.add(id);
  if (responsableUserId && (await repo.findUsuarioActivo(db, responsableUserId))) ids.add(responsableUserId);
  return [...ids];
}

/**
 * Núcleo idempotente de generación de alertas (sin auth; lo invoca el job tras
 * adquirir el lock). Por cada condición: upsert seguro por dedupeKey → reconcilia
 * destinatarios vigentes → audita creación/reactivación. Resuelve las alertas
 * activas cuya condición ya no aparece. Tolera reejecución y ejecución concurrente.
 */
export async function generarAlertasCore(client: PrismaClient, ahora: Date = new Date()): Promise<ResumenGeneracion> {
  const reglas = await repo.listReglas(client);
  const condiciones = await detectarCondiciones(client, ahora, reglas);
  const resumen: ResumenGeneracion = { procesados: condiciones.length, creados: 0, actualizados: 0, resueltas: 0, errores: 0 };

  const vigentesPorTipo = new Map<TipoAlerta, Set<string>>();
  for (const c of condiciones) {
    const set = vigentesPorTipo.get(c.tipo) ?? new Set<string>();
    set.add(c.dedupeKey);
    vigentesPorTipo.set(c.tipo, set);
  }

  for (const c of condiciones) {
    try {
      const { id, accion } = await repo.ensureAlerta(client, c);
      const destinatarios = await resolverDestinatarios(client, c.colegioId, c.responsableUserId);
      await repo.reconciliarDestinatarios(client, id, destinatarios);
      if (accion === "CREADA") {
        resumen.creados += 1;
        await recordAudit(client, { actorUserId: null, action: "INSERT", entity: "Alerta", entityId: id, after: { tipo: c.tipo, entidadId: c.entidadId } });
      } else if (accion === "REACTIVADA") {
        resumen.actualizados += 1;
        await recordAudit(client, { actorUserId: null, action: "UPDATE", entity: "Alerta", entityId: id, after: { tipo: c.tipo, reactivada: true } });
      }
    } catch {
      resumen.errores += 1; // sin filtrar detalles internos
    }
  }

  // Resolución de obsoletas SOLO para tipos con regla activa (una regla desactivada no genera ni resuelve).
  for (const regla of reglas.filter((r) => r.activa)) {
    const vigentes = [...(vigentesPorTipo.get(regla.tipo) ?? new Set<string>())];
    const { ids } = await repo.resolverObsoletas(client, regla.tipo, vigentes);
    resumen.resueltas += ids.length;
    for (const id of ids) {
      await recordAudit(client, { actorUserId: null, action: "UPDATE", entity: "Alerta", entityId: id, after: { resuelta: true } });
    }
  }

  return resumen;
}

export async function generarAlertas(ahora: Date = new Date()): Promise<ResumenGeneracion> {
  return generarAlertasCore(prisma, ahora);
}
