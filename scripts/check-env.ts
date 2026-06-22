import "dotenv/config";
import { checkEnv, isProduction, storageProvider } from "../src/lib/env";

/**
 * Verificación de variables de entorno (Fase 10). Reporta los NOMBRES faltantes,
 * nunca sus valores. Sale con código 1 si falta configuración pertinente al
 * entorno actual (producción / proveedor de almacenamiento / endpoint de jobs).
 */
function main(): void {
  console.log(`check:env — NODE_ENV=${process.env.NODE_ENV ?? "(sin definir)"} · storage=${storageProvider()} · producción=${isProduction()}`);
  const { ok, problems } = checkEnv();
  if (ok) {
    console.log("OK: todas las variables requeridas para esta configuración están presentes.");
    return;
  }
  console.error("Faltan o son inválidas las siguientes variables (por segmento):");
  for (const p of problems) {
    console.error(`  - [${p.segment}] ${p.missing.join(", ")}`);
  }
  process.exit(1);
}

main();
