import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { recordAudit } from "@/modules/auditoria/services/audit-service";

export type ReglaInput = { notaCode: string; requiereTareaIniciada: boolean; requiereTareaCompleta: boolean; requiereReunionRealizada: boolean; requiereReporteCompleto: boolean; requiereEvidencia: boolean; requiereConformidad: boolean };

const NOTAS_VALIDAS = new Set(["B", "A", "AD"]);

export type CriterioConVinculos = {
  criterioId: string; criterioCode: string; criterioNombre: string; moduloNombre: string;
  vinculos: { id: string; induccionId: string; induccionNombre: string; activo: boolean; reglas: ReglaInput[] }[];
};

export async function getConfiguracionEvolucion(): Promise<{ criterios: CriterioConVinculos[]; inducciones: { id: string; nombre: string; code: string }[] }> {
  await requirePermission("diagnosticos.evolucion.configurar");
  const [criterios, inducciones] = await Promise.all([
    prisma.criterioDiagnostico.findMany({
      where: { deletedAt: null, activo: true },
      orderBy: [{ modulo: { orden: "asc" } }, { orden: "asc" }],
      select: {
        id: true, code: true, nombre: true, modulo: { select: { nombre: true } },
        vinculosEvolucion: { where: { deletedAt: null }, select: { id: true, induccionId: true, activo: true, induccion: { select: { nombre: true } }, reglas: true } },
      },
    }),
    prisma.induccion.findMany({ where: { deletedAt: null, activo: true }, select: { id: true, nombre: true, code: true }, orderBy: { orden: "asc" } }),
  ]);
  return {
    criterios: criterios.map((c) => ({
      criterioId: c.id, criterioCode: c.code, criterioNombre: c.nombre, moduloNombre: c.modulo.nombre,
      vinculos: c.vinculosEvolucion.map((v) => ({ id: v.id, induccionId: v.induccionId, induccionNombre: v.induccion.nombre, activo: v.activo, reglas: v.reglas.map((r) => ({ notaCode: r.notaCode, requiereTareaIniciada: r.requiereTareaIniciada, requiereTareaCompleta: r.requiereTareaCompleta, requiereReunionRealizada: r.requiereReunionRealizada, requiereReporteCompleto: r.requiereReporteCompleto, requiereEvidencia: r.requiereEvidencia, requiereConformidad: r.requiereConformidad })) })),
    })),
    inducciones,
  };
}

/** Crea/reemplaza un vínculo criterio↔inducción con sus reglas por nota. Config duplicada rechazada. */
export async function guardarVinculo(input: { criterioId: string; induccionId: string; reglas: ReglaInput[] }): Promise<{ id: string }> {
  const actor = await requirePermission("diagnosticos.evolucion.configurar");
  if (input.reglas.length === 0) throw new ValidationError("Define al menos una regla (B, A o AD).");
  for (const r of input.reglas) {
    if (!NOTAS_VALIDAS.has(r.notaCode)) throw new ValidationError(`Nota objetivo inválida: ${r.notaCode}.`);
    if (![r.requiereTareaIniciada, r.requiereTareaCompleta, r.requiereReunionRealizada, r.requiereReporteCompleto, r.requiereEvidencia, r.requiereConformidad].some(Boolean)) {
      throw new ValidationError(`La regla ${r.notaCode} debe exigir al menos una condición.`);
    }
  }
  try {
    return await prisma.$transaction(async (tx) => {
      const existente = await tx.criterioInduccionVinculo.findFirst({ where: { criterioId: input.criterioId, induccionId: input.induccionId, deletedAt: null }, select: { id: true } });
      const vinculo = existente ?? (await tx.criterioInduccionVinculo.create({ data: { criterioId: input.criterioId, induccionId: input.induccionId }, select: { id: true } }));
      // Reemplaza las reglas (idempotente).
      await tx.criterioEvolucionRegla.deleteMany({ where: { vinculoId: vinculo.id } });
      await tx.criterioEvolucionRegla.createMany({ data: input.reglas.map((r) => ({ vinculoId: vinculo.id, ...r })) });
      await recordAudit(tx, { actorUserId: actor.id, action: existente ? "UPDATE" : "INSERT", entity: "CriterioInduccionVinculo", entityId: vinculo.id, after: { criterioId: input.criterioId, induccionId: input.induccionId, reglas: input.reglas.length } });
      return vinculo;
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new ConflictError("Ya existe un vínculo para ese criterio e inducción.");
    throw e;
  }
}

export async function eliminarVinculo(id: string): Promise<void> {
  const actor = await requirePermission("diagnosticos.evolucion.configurar");
  const v = await prisma.criterioInduccionVinculo.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
  if (!v) throw new NotFoundError("El vínculo no existe.");
  await prisma.$transaction(async (tx) => {
    await tx.criterioInduccionVinculo.update({ where: { id }, data: { deletedAt: new Date(), activo: false } });
    await recordAudit(tx, { actorUserId: actor.id, action: "SOFT_DELETE", entity: "CriterioInduccionVinculo", entityId: id });
  });
}

/** Diagnóstico vigente de un colegio (para mostrar nota inicial vs vigente + revisión). */
export async function getDiagnosticoVigente(colegioId: string) {
  await requirePermission("diagnosticos.ver");
  const vigente = await prisma.diagnosticoVigente.findUnique({
    where: { colegioId },
    include: { detalles: { orderBy: [{ moduloCode: "asc" }, { orden: "asc" }] } },
  });
  return vigente;
}
