-- CreateEnum
CREATE TYPE "EstadoDiagnostico" AS ENUM ('BORRADOR', 'FINALIZADO');

-- CreateEnum
CREATE TYPE "EstadoPlan" AS ENUM ('ABIERTO', 'EN_PROGRESO', 'CERRADO', 'CANCELADO');

-- CreateTable
CREATE TABLE "Calificacion" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "etiqueta" TEXT NOT NULL,
    "valor" INTEGER NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Calificacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModuloDiagnostico" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "ModuloDiagnostico_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CriterioDiagnostico" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "moduloId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "peso" INTEGER NOT NULL DEFAULT 1,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "CriterioDiagnostico_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RangoSalud" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "minPorcentaje" DECIMAL(5,2) NOT NULL,
    "maxPorcentaje" DECIMAL(5,2) NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "RangoSalud_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Diagnostico" (
    "id" TEXT NOT NULL,
    "colegioId" TEXT NOT NULL,
    "creadoPorUserId" TEXT,
    "finalizadoPorUserId" TEXT,
    "estado" "EstadoDiagnostico" NOT NULL DEFAULT 'BORRADOR',
    "escalaSnapshot" JSONB NOT NULL,
    "valorMaximoEscala" INTEGER NOT NULL,
    "rangosSnapshot" JSONB,
    "puntajeObtenido" DOUBLE PRECISION,
    "puntajeMaximo" DOUBLE PRECISION,
    "porcentaje" DECIMAL(5,2),
    "nivelCode" TEXT,
    "nivelNombre" TEXT,
    "observaciones" TEXT,
    "finalizadoAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Diagnostico_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiagnosticoDetalle" (
    "id" TEXT NOT NULL,
    "diagnosticoId" TEXT NOT NULL,
    "criterioId" TEXT,
    "moduloCode" TEXT NOT NULL,
    "moduloNombre" TEXT NOT NULL,
    "criterioCode" TEXT NOT NULL,
    "criterioNombre" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "pesoCriterio" INTEGER NOT NULL DEFAULT 1,
    "calificacionCode" TEXT,
    "calificacionEtiqueta" TEXT,
    "valorCalificacion" INTEGER,
    "aporte" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiagnosticoDetalle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Induccion" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Induccion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TareaInduccion" (
    "id" TEXT NOT NULL,
    "induccionId" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "descripcion" TEXT,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "peso" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "TareaInduccion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EstadoTarea" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "EstadoTarea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanRecuperacion" (
    "id" TEXT NOT NULL,
    "colegioId" TEXT NOT NULL,
    "diagnosticoId" TEXT NOT NULL,
    "estado" "EstadoPlan" NOT NULL DEFAULT 'ABIERTO',
    "vigente" BOOLEAN NOT NULL DEFAULT true,
    "responsableUserId" TEXT,
    "objetivo" TEXT,
    "fechaInicio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fechaObjetivo" TIMESTAMP(3),
    "observaciones" TEXT,
    "progreso" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "cerradoPorUserId" TEXT,
    "cerradoAt" TIMESTAMP(3),
    "canceladoAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "PlanRecuperacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanInduccion" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "induccionId" TEXT,
    "code" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "peso" INTEGER NOT NULL DEFAULT 1,
    "progreso" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "PlanInduccion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TareaPlan" (
    "id" TEXT NOT NULL,
    "planInduccionId" TEXT NOT NULL,
    "estadoTareaId" TEXT,
    "titulo" TEXT NOT NULL,
    "descripcion" TEXT,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "peso" INTEGER NOT NULL DEFAULT 1,
    "responsableUserId" TEXT,
    "acuerdos" TEXT,
    "proximaAccion" TEXT,
    "proximaFecha" TIMESTAMP(3),
    "avance" INTEGER NOT NULL DEFAULT 0,
    "observaciones" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "TareaPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvidenciaPlan" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "tareaId" TEXT,
    "nombre" TEXT NOT NULL,
    "tipoMime" TEXT NOT NULL,
    "tamanoBytes" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "subidoPorUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "EvidenciaPlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Calificacion_code_key" ON "Calificacion"("code");

-- CreateIndex
CREATE INDEX "Calificacion_activo_idx" ON "Calificacion"("activo");

-- CreateIndex
CREATE INDEX "Calificacion_deletedAt_idx" ON "Calificacion"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ModuloDiagnostico_code_key" ON "ModuloDiagnostico"("code");

-- CreateIndex
CREATE INDEX "ModuloDiagnostico_activo_idx" ON "ModuloDiagnostico"("activo");

-- CreateIndex
CREATE INDEX "ModuloDiagnostico_deletedAt_idx" ON "ModuloDiagnostico"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "CriterioDiagnostico_code_key" ON "CriterioDiagnostico"("code");

-- CreateIndex
CREATE INDEX "CriterioDiagnostico_moduloId_idx" ON "CriterioDiagnostico"("moduloId");

-- CreateIndex
CREATE INDEX "CriterioDiagnostico_activo_idx" ON "CriterioDiagnostico"("activo");

-- CreateIndex
CREATE INDEX "CriterioDiagnostico_deletedAt_idx" ON "CriterioDiagnostico"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "RangoSalud_code_key" ON "RangoSalud"("code");

-- CreateIndex
CREATE INDEX "RangoSalud_activo_idx" ON "RangoSalud"("activo");

-- CreateIndex
CREATE INDEX "RangoSalud_deletedAt_idx" ON "RangoSalud"("deletedAt");

-- CreateIndex
CREATE INDEX "Diagnostico_colegioId_idx" ON "Diagnostico"("colegioId");

-- CreateIndex
CREATE INDEX "Diagnostico_estado_idx" ON "Diagnostico"("estado");

-- CreateIndex
CREATE INDEX "Diagnostico_deletedAt_idx" ON "Diagnostico"("deletedAt");

-- CreateIndex
CREATE INDEX "Diagnostico_createdAt_idx" ON "Diagnostico"("createdAt");

-- CreateIndex
CREATE INDEX "DiagnosticoDetalle_diagnosticoId_idx" ON "DiagnosticoDetalle"("diagnosticoId");

-- CreateIndex
CREATE UNIQUE INDEX "DiagnosticoDetalle_diagnosticoId_criterioCode_key" ON "DiagnosticoDetalle"("diagnosticoId", "criterioCode");

-- CreateIndex
CREATE UNIQUE INDEX "Induccion_code_key" ON "Induccion"("code");

-- CreateIndex
CREATE INDEX "Induccion_activo_idx" ON "Induccion"("activo");

-- CreateIndex
CREATE INDEX "Induccion_deletedAt_idx" ON "Induccion"("deletedAt");

-- CreateIndex
CREATE INDEX "TareaInduccion_induccionId_idx" ON "TareaInduccion"("induccionId");

-- CreateIndex
CREATE INDEX "TareaInduccion_deletedAt_idx" ON "TareaInduccion"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "EstadoTarea_code_key" ON "EstadoTarea"("code");

-- CreateIndex
CREATE INDEX "EstadoTarea_activo_idx" ON "EstadoTarea"("activo");

-- CreateIndex
CREATE INDEX "EstadoTarea_deletedAt_idx" ON "EstadoTarea"("deletedAt");

-- CreateIndex
CREATE INDEX "PlanRecuperacion_colegioId_idx" ON "PlanRecuperacion"("colegioId");

-- CreateIndex
CREATE INDEX "PlanRecuperacion_diagnosticoId_idx" ON "PlanRecuperacion"("diagnosticoId");

-- CreateIndex
CREATE INDEX "PlanRecuperacion_estado_idx" ON "PlanRecuperacion"("estado");

-- CreateIndex
CREATE INDEX "PlanRecuperacion_deletedAt_idx" ON "PlanRecuperacion"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "PlanRecuperacion_diagnostico_vigente_unico" ON "PlanRecuperacion"("diagnosticoId") WHERE ("vigente" = true);

-- CreateIndex
CREATE INDEX "PlanInduccion_planId_idx" ON "PlanInduccion"("planId");

-- CreateIndex
CREATE INDEX "PlanInduccion_deletedAt_idx" ON "PlanInduccion"("deletedAt");

-- CreateIndex
CREATE INDEX "TareaPlan_planInduccionId_idx" ON "TareaPlan"("planInduccionId");

-- CreateIndex
CREATE INDEX "TareaPlan_estadoTareaId_idx" ON "TareaPlan"("estadoTareaId");

-- CreateIndex
CREATE INDEX "TareaPlan_deletedAt_idx" ON "TareaPlan"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "EvidenciaPlan_storageKey_key" ON "EvidenciaPlan"("storageKey");

-- CreateIndex
CREATE INDEX "EvidenciaPlan_planId_idx" ON "EvidenciaPlan"("planId");

-- CreateIndex
CREATE INDEX "EvidenciaPlan_tareaId_idx" ON "EvidenciaPlan"("tareaId");

-- CreateIndex
CREATE INDEX "EvidenciaPlan_deletedAt_idx" ON "EvidenciaPlan"("deletedAt");

-- AddForeignKey
ALTER TABLE "CriterioDiagnostico" ADD CONSTRAINT "CriterioDiagnostico_moduloId_fkey" FOREIGN KEY ("moduloId") REFERENCES "ModuloDiagnostico"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Diagnostico" ADD CONSTRAINT "Diagnostico_colegioId_fkey" FOREIGN KEY ("colegioId") REFERENCES "Colegio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiagnosticoDetalle" ADD CONSTRAINT "DiagnosticoDetalle_diagnosticoId_fkey" FOREIGN KEY ("diagnosticoId") REFERENCES "Diagnostico"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TareaInduccion" ADD CONSTRAINT "TareaInduccion_induccionId_fkey" FOREIGN KEY ("induccionId") REFERENCES "Induccion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanRecuperacion" ADD CONSTRAINT "PlanRecuperacion_colegioId_fkey" FOREIGN KEY ("colegioId") REFERENCES "Colegio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanRecuperacion" ADD CONSTRAINT "PlanRecuperacion_diagnosticoId_fkey" FOREIGN KEY ("diagnosticoId") REFERENCES "Diagnostico"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanInduccion" ADD CONSTRAINT "PlanInduccion_planId_fkey" FOREIGN KEY ("planId") REFERENCES "PlanRecuperacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanInduccion" ADD CONSTRAINT "PlanInduccion_induccionId_fkey" FOREIGN KEY ("induccionId") REFERENCES "Induccion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TareaPlan" ADD CONSTRAINT "TareaPlan_planInduccionId_fkey" FOREIGN KEY ("planInduccionId") REFERENCES "PlanInduccion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TareaPlan" ADD CONSTRAINT "TareaPlan_estadoTareaId_fkey" FOREIGN KEY ("estadoTareaId") REFERENCES "EstadoTarea"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenciaPlan" ADD CONSTRAINT "EvidenciaPlan_planId_fkey" FOREIGN KEY ("planId") REFERENCES "PlanRecuperacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenciaPlan" ADD CONSTRAINT "EvidenciaPlan_tareaId_fkey" FOREIGN KEY ("tareaId") REFERENCES "TareaPlan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
