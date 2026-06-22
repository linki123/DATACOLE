/**
 * Guard obligatorio de base para E2E (Fase 10). Las pruebas E2E SOLO pueden operar
 * contra una base llamada EXACTAMENTE `sistema_colegios_e2e`. NUNCA deben tocar
 * `sistema_colegios`, `sistema_colegios_test` ni `sistema_colegios_shadow`.
 */
export const E2E_DB_NAME = "sistema_colegios_e2e";
const PROHIBIDAS = ["sistema_colegios", "sistema_colegios_test", "sistema_colegios_shadow"];

export function nombreDeBase(url: string): string | undefined {
  return url.match(/\/([^/?]+)(?:\?|$)/)?.[1];
}

/** Lanza si la base no es exactamente la E2E o si coincide con una base protegida. */
export function assertE2EDatabase(): string {
  const url = process.env.E2E_DATABASE_URL;
  if (!url) throw new Error("E2E_DATABASE_URL no está definida.");
  const name = nombreDeBase(url);
  if (name !== E2E_DB_NAME || PROHIBIDAS.includes(name)) {
    throw new Error(`Guard E2E: la base debe ser exactamente "${E2E_DB_NAME}" (detectado: "${name ?? "?"}"). Abortado.`);
  }
  return url;
}

/** ¿Está configurado el entorno E2E? (las suites se omiten si no). */
export function e2eDisponible(): boolean {
  return Boolean(process.env.E2E_DATABASE_URL);
}
