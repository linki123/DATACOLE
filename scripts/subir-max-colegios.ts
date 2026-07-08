import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

/**
 * Script puntual de mantenimiento: sube el límite de colegios (`maxColegios`) de
 * TODOS los asesores activos al nuevo valor. Idempotente (solo toca los que difieren)
 * y no destructivo. Autorizado por el usuario para elevar el tope de 50 a 60.
 *
 * Uso: npx tsx scripts/subir-max-colegios.ts
 */
const NUEVO_MAX = 60;

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL no está definida en el entorno.");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  const activos = await prisma.asesorProfile.findMany({
    where: { deletedAt: null },
    select: { id: true, maxColegios: true },
  });
  const distintos = activos.filter((p) => p.maxColegios !== NUEVO_MAX).length;

  const res = await prisma.asesorProfile.updateMany({
    where: { deletedAt: null, maxColegios: { not: NUEVO_MAX } },
    data: { maxColegios: NUEVO_MAX },
  });

  console.log(`Perfiles de asesor activos: ${activos.length}`);
  console.log(`Con un valor distinto de ${NUEVO_MAX} antes: ${distintos}`);
  console.log(`Actualizados a maxColegios=${NUEVO_MAX}: ${res.count}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
