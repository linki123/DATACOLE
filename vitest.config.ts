import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    // Entorno por defecto node; los `*.test.tsx` declaran `// @vitest-environment jsdom`.
    environment: "node",
    // Habilita el afterEach global para el auto-cleanup de Testing Library.
    globals: true,
    include: ["src/**/*.test.{ts,tsx}"],
    // Las pruebas de integración (BD real) se ejecutan por separado.
    exclude: ["**/node_modules/**", "**/dist/**", "**/*.integration.test.ts"],
  },
});
