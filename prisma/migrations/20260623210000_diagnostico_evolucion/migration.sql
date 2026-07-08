-- M-DIAG-EVO: evolución automática del diagnóstico desde el avance de inducciones. Aditivo.

CREATE TYPE "OrigenNotaVigente" AS ENUM ('DIAGNOSTICO', 'AUTOMATICO', 'MANUAL');
CREATE TYPE "EstadoNotaVigente" AS ENUM ('VIGENTE', 'REVISION_REQUERIDA');

-- CriterioInduccionVinculo
CREATE TABLE "CriterioInduccionVinculo" (
    "id" TEXT NOT NULL,
    "criterioId" TEXT NOT NULL,
    "induccionId" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    CONSTRAINT "CriterioInduccionVinculo_pkey" PRIMARY KEY ("id")
);

-- CriterioEvolucionRegla
CREATE TABLE "CriterioEvolucionRegla" (
    "id" TEXT NOT NULL,
    "vinculoId" TEXT NOT NULL,
    "notaCode" TEXT NOT NULL,
    "requiereTareaIniciada" BOOLEAN NOT NULL DEFAULT false,
    "requiereTareaCompleta" BOOLEAN NOT NULL DEFAULT false,
    "requiereReunionRealizada" BOOLEAN NOT NULL DEFAULT false,
    "requiereReporteCompleto" BOOLEAN NOT NULL DEFAULT false,
    "requiereEvidencia" BOOLEAN NOT NULL DEFAULT false,
    "requiereConformidad" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CriterioEvolucionRegla_pkey" PRIMARY KEY ("id")
);

-- DiagnosticoVigente
CREATE TABLE "DiagnosticoVigente" (
    "id" TEXT NOT NULL,
    "colegioId" TEXT NOT NULL,
    "diagnosticoOrigenId" TEXT NOT NULL,
    "escalaSnapshot" JSONB NOT NULL,
    "rangosSnapshot" JSONB,
    "valorMaximoEscala" INTEGER NOT NULL,
    "puntajeObtenido" DOUBLE PRECISION,
    "puntajeMaximo" DOUBLE PRECISION,
    "porcentaje" DECIMAL(5,2),
    "nivelCode" TEXT,
    "nivelNombre" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DiagnosticoVigente_pkey" PRIMARY KEY ("id")
);

-- DiagnosticoVigenteDetalle
CREATE TABLE "DiagnosticoVigenteDetalle" (
    "id" TEXT NOT NULL,
    "vigenteId" TEXT NOT NULL,
    "criterioCode" TEXT NOT NULL,
    "criterioNombre" TEXT NOT NULL,
    "moduloCode" TEXT NOT NULL,
    "moduloNombre" TEXT NOT NULL,
    "pesoCriterio" INTEGER NOT NULL DEFAULT 1,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "notaInicialCode" TEXT NOT NULL,
    "notaVigenteCode" TEXT NOT NULL,
    "valorVigente" INTEGER NOT NULL DEFAULT 0,
    "origen" "OrigenNotaVigente" NOT NULL DEFAULT 'DIAGNOSTICO',
    "estado" "EstadoNotaVigente" NOT NULL DEFAULT 'VIGENTE',
    "condicionesResumen" JSONB,
    "ultimaActualizacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DiagnosticoVigenteDetalle_pkey" PRIMARY KEY ("id")
);

-- DiagnosticoEvolucionLog
CREATE TABLE "DiagnosticoEvolucionLog" (
    "id" TEXT NOT NULL,
    "vigenteId" TEXT NOT NULL,
    "criterioCode" TEXT NOT NULL,
    "notaAnterior" TEXT,
    "notaNueva" TEXT NOT NULL,
    "motivo" TEXT NOT NULL,
    "induccionCode" TEXT,
    "planInduccionId" TEXT,
    "reunionId" TEXT,
    "reporteId" TEXT,
    "disparadoPorUserId" TEXT,
    "origenAutomatico" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DiagnosticoEvolucionLog_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE UNIQUE INDEX "CriterioInduccionVinculo_unico" ON "CriterioInduccionVinculo"("criterioId", "induccionId") WHERE "deletedAt" IS NULL;
CREATE INDEX "CriterioInduccionVinculo_criterioId_idx" ON "CriterioInduccionVinculo"("criterioId");
CREATE INDEX "CriterioInduccionVinculo_induccionId_idx" ON "CriterioInduccionVinculo"("induccionId");
CREATE INDEX "CriterioInduccionVinculo_deletedAt_idx" ON "CriterioInduccionVinculo"("deletedAt");

CREATE UNIQUE INDEX "CriterioEvolucionRegla_vinculoId_notaCode_key" ON "CriterioEvolucionRegla"("vinculoId", "notaCode");
CREATE INDEX "CriterioEvolucionRegla_vinculoId_idx" ON "CriterioEvolucionRegla"("vinculoId");

CREATE UNIQUE INDEX "DiagnosticoVigente_colegioId_key" ON "DiagnosticoVigente"("colegioId");
CREATE INDEX "DiagnosticoVigente_nivelCode_idx" ON "DiagnosticoVigente"("nivelCode");

CREATE UNIQUE INDEX "DiagnosticoVigenteDetalle_vigenteId_criterioCode_key" ON "DiagnosticoVigenteDetalle"("vigenteId", "criterioCode");
CREATE INDEX "DiagnosticoVigenteDetalle_vigenteId_idx" ON "DiagnosticoVigenteDetalle"("vigenteId");

CREATE INDEX "DiagnosticoEvolucionLog_vigenteId_createdAt_idx" ON "DiagnosticoEvolucionLog"("vigenteId", "createdAt");
CREATE INDEX "DiagnosticoEvolucionLog_criterioCode_idx" ON "DiagnosticoEvolucionLog"("criterioCode");

-- Foreign keys
ALTER TABLE "CriterioInduccionVinculo" ADD CONSTRAINT "CriterioInduccionVinculo_criterioId_fkey" FOREIGN KEY ("criterioId") REFERENCES "CriterioDiagnostico"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CriterioInduccionVinculo" ADD CONSTRAINT "CriterioInduccionVinculo_induccionId_fkey" FOREIGN KEY ("induccionId") REFERENCES "Induccion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CriterioEvolucionRegla" ADD CONSTRAINT "CriterioEvolucionRegla_vinculoId_fkey" FOREIGN KEY ("vinculoId") REFERENCES "CriterioInduccionVinculo"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DiagnosticoVigenteDetalle" ADD CONSTRAINT "DiagnosticoVigenteDetalle_vigenteId_fkey" FOREIGN KEY ("vigenteId") REFERENCES "DiagnosticoVigente"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DiagnosticoEvolucionLog" ADD CONSTRAINT "DiagnosticoEvolucionLog_vigenteId_fkey" FOREIGN KEY ("vigenteId") REFERENCES "DiagnosticoVigente"("id") ON DELETE CASCADE ON UPDATE CASCADE;
