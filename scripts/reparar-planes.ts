import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { repararPlanesIncompletosCore } from "../src/modules/recuperacion/services/plan-service";

/**
 * Reparación administrativa e idempotente de planes de recuperación incompletos:
 * agrega a cada plan vigente las inducciones oficiales activas que falten (copiando
 * sus tareas), sin duplicar, sin sobreescribir avances ni eliminar históricos.
 * También disponible como servicio `repararPlanesIncompletos()` (permiso
 * `configuracion.gestionar`). NO usa reset ni operaciones destructivas.
 */
async function main(): Promise<void> {
  const r = await repararPlanesIncompletosCore(prisma, null);
  console.log(`Reparación de planes — revisados: ${r.planesRevisados}, reparados: ${r.planesReparados}, inducciones agregadas: ${r.induccionesAgregadas}.`);
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
