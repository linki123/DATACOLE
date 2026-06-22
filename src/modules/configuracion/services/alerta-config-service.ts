import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { NotFoundError } from "@/lib/errors";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { TIPOS_CON_ANTICIPACION, type TipoAlerta } from "@/modules/alertas/tipos";
import * as repo from "@/modules/alertas/repositories/alerta-repository";
import type { ReglaAlertaUpdateInput } from "@/modules/configuracion/schemas/alerta-config-schema";

const CONFIG = "configuracion.gestionar";

export async function getReglasAlerta() {
  await requirePermission(CONFIG);
  return repo.listReglasConfig();
}

export async function updateReglaAlerta(tipo: TipoAlerta, input: ReglaAlertaUpdateInput): Promise<void> {
  const actor = await requirePermission(CONFIG);
  const existe = await repo.findReglaPorTipo(tipo);
  if (!existe) throw new NotFoundError("La regla de alerta no existe.");
  // Solo los tipos con ventana usan anticipación; los demás la fuerzan a null.
  const anticipacionHoras = TIPOS_CON_ANTICIPACION.has(tipo) ? (input.anticipacionHoras ?? null) : null;
  await prisma.$transaction(async (tx) => {
    await repo.updateReglaPorTipo(tx, tipo, { activa: input.activa, anticipacionHoras, severidad: input.severidad, orden: input.orden });
    await recordAudit(tx, { actorUserId: actor.id, action: "UPDATE", entity: "ReglaAlerta", entityId: tipo, after: { activa: input.activa, anticipacionHoras, severidad: input.severidad } });
  });
}
