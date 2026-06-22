import { defineConfig, devices } from "@playwright/test";

/**
 * Configuración E2E (Fase 10). Requiere un entorno DEDICADO:
 *  - `E2E_DATABASE_URL` apuntando a `sistema_colegios_e2e` (ver e2e/guards.ts),
 *  - la aplicación de prueba corriendo en `E2E_BASE_URL` (por defecto :3000),
 *  - el navegador de Playwright instalado (`npx playwright install chromium`).
 *
 * Si el entorno no está disponible, las suites se omiten (no fallan) y `test:e2e`
 * NO forma parte de la validación obligatoria.
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  reporter: "list",
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
