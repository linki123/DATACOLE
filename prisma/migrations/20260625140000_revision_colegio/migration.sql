-- Revisión de colegio: registro explícito de la meta diaria "Revisiones a colegios".
-- Reemplaza la métrica incorrecta basada en reuniones por una fuente propia.
-- Idempotente: re-ejecutarla no produce error.

-- 1) Enum de resultado de la revisión.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ResultadoRevision') THEN
    CREATE TYPE "ResultadoRevision" AS ENUM ('SIN_CAMBIOS', 'CON_CAMBIOS');
  END IF;
END $$;

-- 2) Tabla de revisiones (historial inmutable, sin soft delete).
CREATE TABLE IF NOT EXISTS "RevisionColegio" (
  "id" TEXT NOT NULL,
  "colegioId" TEXT NOT NULL,
  "asesorUserId" TEXT NOT NULL,
  "diagnosticoBaseId" TEXT,
  "diagnosticoNuevoId" TEXT,
  "resultado" "ResultadoRevision" NOT NULL,
  "cantidadCriteriosRevisados" INTEGER NOT NULL DEFAULT 0,
  "cantidadCambios" INTEGER NOT NULL DEFAULT 0,
  "porcentajeObservado" DECIMAL(5,2),
  "nivelObservadoCode" TEXT,
  "nivelObservadoNombre" TEXT,
  "observacion" TEXT,
  "revisadaAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RevisionColegio_pkey" PRIMARY KEY ("id")
);

-- 3) Índices (incluye el del conteo de la meta por asesor y día).
CREATE INDEX IF NOT EXISTS "RevisionColegio_colegioId_idx" ON "RevisionColegio"("colegioId");
CREATE INDEX IF NOT EXISTS "RevisionColegio_asesorUserId_idx" ON "RevisionColegio"("asesorUserId");
CREATE INDEX IF NOT EXISTS "RevisionColegio_revisadaAt_idx" ON "RevisionColegio"("revisadaAt");
CREATE INDEX IF NOT EXISTS "RevisionColegio_asesorUserId_revisadaAt_idx" ON "RevisionColegio"("asesorUserId", "revisadaAt");
CREATE INDEX IF NOT EXISTS "RevisionColegio_colegioId_revisadaAt_idx" ON "RevisionColegio"("colegioId", "revisadaAt");

-- 4) Claves foráneas (Restrict: conservan el historial; colegios/usuarios usan soft delete).
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'RevisionColegio_colegioId_fkey') THEN
    ALTER TABLE "RevisionColegio" ADD CONSTRAINT "RevisionColegio_colegioId_fkey"
      FOREIGN KEY ("colegioId") REFERENCES "Colegio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'RevisionColegio_asesorUserId_fkey') THEN
    ALTER TABLE "RevisionColegio" ADD CONSTRAINT "RevisionColegio_asesorUserId_fkey"
      FOREIGN KEY ("asesorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- 5) Limpieza de la métrica incorrecta (revisiones a partir de reuniones).
--    Sin snapshots válidos: se elimina la meta y sus snapshots; el seed crea
--    REVISIONES_COLEGIOS_DIARIO con la fuente correcta. Idempotente.
DELETE FROM "MetaPeriodoSnapshot" WHERE "metaCode" IN ('REVISIONES_COLEGIOS', 'CUENTAS_REVISADAS');
DELETE FROM "Meta" WHERE "code" IN ('REVISIONES_COLEGIOS') OR "metricaCode" IN ('CUENTAS_REVISADAS');
