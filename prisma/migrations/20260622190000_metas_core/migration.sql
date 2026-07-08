-- M16: núcleo de metas y snapshots de cumplimiento (aditivo, no destructivo).

-- CreateEnum
CREATE TYPE "MetaPeriodicidad" AS ENUM ('DIARIA', 'SEMANAL', 'MENSUAL');
CREATE TYPE "MetaTipoMedicion" AS ENUM ('CANTIDAD', 'RANGO', 'PORCENTAJE', 'CUMPLIMIENTO_BOOLEANO', 'ENTREGABLE', 'INDICADOR');
CREATE TYPE "MetaAlcance" AS ENUM ('GLOBAL', 'ROL', 'EQUIPO', 'ASESOR');
CREATE TYPE "EstadoMeta" AS ENUM ('CUMPLIDA', 'EN_PROGRESO', 'EN_RIESGO', 'NO_CUMPLIDA', 'SIN_DATOS', 'NO_APLICA');

-- CreateTable
CREATE TABLE "Meta" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "periodicidad" "MetaPeriodicidad" NOT NULL,
    "tipoMedicion" "MetaTipoMedicion" NOT NULL,
    "unidad" TEXT,
    "valorMinimo" DECIMAL(12,2),
    "valorObjetivo" DECIMAL(12,2),
    "valorMaximo" DECIMAL(12,2),
    "alcance" "MetaAlcance" NOT NULL DEFAULT 'ROL',
    "rolCode" TEXT,
    "metricaCode" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    CONSTRAINT "Meta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MetaPeriodoSnapshot" (
    "id" TEXT NOT NULL,
    "metaId" TEXT,
    "metaCode" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "periodicidad" "MetaPeriodicidad" NOT NULL,
    "tipoMedicion" "MetaTipoMedicion" NOT NULL,
    "unidad" TEXT,
    "valorMinimo" DECIMAL(12,2),
    "valorObjetivo" DECIMAL(12,2),
    "valorMaximo" DECIMAL(12,2),
    "resultado" DECIMAL(12,2) NOT NULL,
    "diferencia" DECIMAL(12,2),
    "porcentaje" DECIMAL(7,2),
    "estado" "EstadoMeta" NOT NULL,
    "periodoInicio" TIMESTAMP(3) NOT NULL,
    "periodoFin" TIMESTAMP(3) NOT NULL,
    "fechaCalculo" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "alcanceKey" TEXT NOT NULL,
    "asesorProfileId" TEXT,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MetaPeriodoSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Meta_code_key" ON "Meta"("code");
CREATE INDEX "Meta_activa_idx" ON "Meta"("activa");
CREATE INDEX "Meta_periodicidad_idx" ON "Meta"("periodicidad");
CREATE INDEX "Meta_deletedAt_idx" ON "Meta"("deletedAt");
CREATE UNIQUE INDEX "MetaPeriodoSnapshot_periodo_unico" ON "MetaPeriodoSnapshot"("metaCode", "alcanceKey", "periodoInicio", "periodoFin");
CREATE INDEX "MetaPeriodoSnapshot_periodoInicio_periodoFin_idx" ON "MetaPeriodoSnapshot"("periodoInicio", "periodoFin");
CREATE INDEX "MetaPeriodoSnapshot_asesorProfileId_idx" ON "MetaPeriodoSnapshot"("asesorProfileId");
CREATE INDEX "MetaPeriodoSnapshot_metaCode_idx" ON "MetaPeriodoSnapshot"("metaCode");

-- AddForeignKey
ALTER TABLE "MetaPeriodoSnapshot" ADD CONSTRAINT "MetaPeriodoSnapshot_metaId_fkey" FOREIGN KEY ("metaId") REFERENCES "Meta"("id") ON DELETE SET NULL ON UPDATE CASCADE;
