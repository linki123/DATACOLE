import "dotenv/config";
import { defineConfig, env } from "prisma/config";

// Configuración del CLI de Prisma 7 (no se usa en runtime).
// La URL vive aquí, no en schema.prisma. La base sombra es exclusiva para
// las migraciones de Prisma (ver docs/PROGRESS.md, Fase 2B).
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: env("DATABASE_URL"),
    shadowDatabaseUrl: env("SHADOW_DATABASE_URL"),
  },
});
