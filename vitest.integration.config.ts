import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

// Pruebas de integración contra PostgreSQL real (base dedicada `sistema_colegios_test`).
// Requiere TEST_DATABASE_URL; los tests se omiten si no está definida.
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    include: ["src/**/*.integration.test.ts"],
    // Carga .env (DATABASE_URL y TEST_DATABASE_URL) antes de importar los módulos.
    setupFiles: ["dotenv/config"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // Evita que distintos archivos trunquen la misma base simultáneamente.
    fileParallelism: false,
  },
});
