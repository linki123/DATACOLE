import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";
import { CODE_SEMAFORO_DEFAULT, UMBRAL_PROXIMO_DEFAULT } from "@/modules/asignaciones/semaforo";

export type SemaforoConfig = { umbralProximoPorcentaje: number };

/** Configuración vigente del semáforo. Si no hay fila, devuelve el valor por defecto. */
export async function getSemaforoConfig(db: DbClient = prisma): Promise<SemaforoConfig> {
  const row = await db.configuracionSemaforo.findUnique({
    where: { code: CODE_SEMAFORO_DEFAULT },
    select: { umbralProximoPorcentaje: true },
  });
  return { umbralProximoPorcentaje: row?.umbralProximoPorcentaje ?? UMBRAL_PROXIMO_DEFAULT };
}

/** Inserta o actualiza la única configuración (code estable). Devuelve antes/después. */
export async function upsertSemaforoConfig(
  umbralProximoPorcentaje: number,
  db: DbClient = prisma,
): Promise<{ before: number | null; after: number }> {
  const prev = await db.configuracionSemaforo.findUnique({
    where: { code: CODE_SEMAFORO_DEFAULT },
    select: { umbralProximoPorcentaje: true },
  });
  await db.configuracionSemaforo.upsert({
    where: { code: CODE_SEMAFORO_DEFAULT },
    update: { umbralProximoPorcentaje },
    create: { code: CODE_SEMAFORO_DEFAULT, umbralProximoPorcentaje },
  });
  return { before: prev?.umbralProximoPorcentaje ?? null, after: umbralProximoPorcentaje };
}
