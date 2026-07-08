import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";
import { evaluarFlujoInduccion, type FlujoResultado } from "@/modules/recuperacion/flujo-induccion";

/**
 * Calcula el flujo (etapa + siguiente acción) de un conjunto de inducciones en lote
 * (sin N+1), a partir de sus reuniones vinculadas (`ReunionInduccion`), reportes y
 * avance de tareas. Reutiliza el motor puro `evaluarFlujoInduccion`.
 */
export async function getFlujoPorInducciones(
  planInduccionIds: string[],
  ahora: Date,
  db: DbClient = prisma,
): Promise<Map<string, FlujoResultado>> {
  const out = new Map<string, FlujoResultado>();
  if (planInduccionIds.length === 0) return out;

  const [vinculos, reportes, inducciones] = await Promise.all([
    db.reunionInduccion.findMany({
      where: { planInduccionId: { in: planInduccionIds } },
      select: { planInduccionId: true, reunion: { select: { estado: true, fecha: true } } },
    }),
    db.reporteInduccion.findMany({
      where: { planInduccionId: { in: planInduccionIds }, deletedAt: null },
      select: { planInduccionId: true, estado: true },
    }),
    db.planInduccion.findMany({ where: { id: { in: planInduccionIds } }, select: { id: true, progreso: true } }),
  ]);

  const progresoPorId = new Map(inducciones.map((i) => [i.id, Number(i.progreso)]));
  const reporteCerrado = new Set(reportes.filter((r) => r.estado === "CERRADO").map((r) => r.planInduccionId));

  for (const id of planInduccionIds) {
    const reuniones = vinculos.filter((v) => v.planInduccionId === id);

    const reunionRealizada = reuniones.some((m) => m.reunion.estado === "REALIZADA");
    const activa = reuniones.filter((m) => m.reunion.estado === "PROGRAMADA" || m.reunion.estado === "CONFIRMADA" || m.reunion.estado === "REPROGRAMADA");
    const confirmada = activa.find((m) => m.reunion.estado === "CONFIRMADA");
    const programada = activa[0];
    const reunionEstado = confirmada ? ("CONFIRMADA" as const) : programada ? ("PROGRAMADA" as const) : null;
    const proximaFecha = (confirmada ?? programada)?.reunion.fecha ?? null;

    out.set(
      id,
      evaluarFlujoInduccion(
        {
          reunionEstado,
          reunionRealizada,
          reporteCompleto: reporteCerrado.has(id),
          progresoTareas: progresoPorId.get(id) ?? 0,
          proximaFecha,
        },
        ahora,
      ),
    );
  }
  return out;
}
