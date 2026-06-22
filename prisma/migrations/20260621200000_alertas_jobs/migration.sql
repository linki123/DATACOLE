-- CreateEnum
CREATE TYPE "TipoAlerta" AS ENUM ('TICKET_PRIMERA_RESPUESTA_PROXIMA', 'TICKET_PRIMERA_RESPUESTA_VENCIDA', 'TICKET_RESOLUCION_PROXIMA', 'TICKET_RESOLUCION_VENCIDA', 'TICKET_SIN_RESPONSABLE', 'REUNION_PROXIMA', 'SEGUIMIENTO_VENCIDO', 'ACUERDO_PROXIMO', 'ACUERDO_VENCIDO', 'TAREA_PROXIMA', 'TAREA_VENCIDA', 'PLAN_ATRASADO');

-- CreateEnum
CREATE TYPE "Severidad" AS ENUM ('INFO', 'ADVERTENCIA', 'CRITICA');

-- CreateEnum
CREATE TYPE "EstadoAlerta" AS ENUM ('ACTIVA', 'RESUELTA');

-- CreateEnum
CREATE TYPE "EstadoPersonalAlerta" AS ENUM ('NO_LEIDA', 'LEIDA', 'DESCARTADA');

-- CreateEnum
CREATE TYPE "EstadoJob" AS ENUM ('EN_CURSO', 'OK', 'ERROR');

-- CreateTable
CREATE TABLE "ReglaAlerta" (
    "id" TEXT NOT NULL,
    "tipo" "TipoAlerta" NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "anticipacionHoras" INTEGER,
    "severidad" "Severidad" NOT NULL DEFAULT 'ADVERTENCIA',
    "orden" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReglaAlerta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Alerta" (
    "id" TEXT NOT NULL,
    "tipo" "TipoAlerta" NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "entidadTipo" TEXT NOT NULL,
    "entidadId" TEXT NOT NULL,
    "colegioId" TEXT,
    "severidad" "Severidad" NOT NULL,
    "titulo" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "fechaRelevante" TIMESTAMP(3),
    "detectadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estado" "EstadoAlerta" NOT NULL DEFAULT 'ACTIVA',
    "resolvedAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Alerta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AlertaDestinatario" (
    "id" TEXT NOT NULL,
    "alertaId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "estadoPersonal" "EstadoPersonalAlerta" NOT NULL DEFAULT 'NO_LEIDA',
    "leidaEn" TIMESTAMP(3),
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "retiradoEn" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AlertaDestinatario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobExecution" (
    "id" TEXT NOT NULL,
    "jobCode" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "estado" "EstadoJob" NOT NULL DEFAULT 'EN_CURSO',
    "procesados" INTEGER NOT NULL DEFAULT 0,
    "creados" INTEGER NOT NULL DEFAULT 0,
    "actualizados" INTEGER NOT NULL DEFAULT 0,
    "errores" INTEGER NOT NULL DEFAULT 0,
    "mensaje" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobExecution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobLock" (
    "id" TEXT NOT NULL,
    "jobCode" TEXT NOT NULL,
    "lockToken" TEXT NOT NULL,
    "lockedUntil" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobLock_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ReglaAlerta_tipo_key" ON "ReglaAlerta"("tipo");

-- CreateIndex
CREATE UNIQUE INDEX "Alerta_dedupeKey_key" ON "Alerta"("dedupeKey");

-- CreateIndex
CREATE INDEX "Alerta_colegioId_estado_idx" ON "Alerta"("colegioId", "estado");

-- CreateIndex
CREATE INDEX "Alerta_estado_tipo_idx" ON "Alerta"("estado", "tipo");

-- CreateIndex
CREATE INDEX "Alerta_entidadTipo_entidadId_idx" ON "Alerta"("entidadTipo", "entidadId");

-- CreateIndex
CREATE INDEX "Alerta_deletedAt_idx" ON "Alerta"("deletedAt");

-- CreateIndex
CREATE INDEX "AlertaDestinatario_userId_activo_estadoPersonal_idx" ON "AlertaDestinatario"("userId", "activo", "estadoPersonal");

-- CreateIndex
CREATE UNIQUE INDEX "AlertaDestinatario_alertaId_userId_key" ON "AlertaDestinatario"("alertaId", "userId");

-- CreateIndex
CREATE INDEX "JobExecution_jobCode_startedAt_idx" ON "JobExecution"("jobCode", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "JobLock_jobCode_key" ON "JobLock"("jobCode");

-- AddForeignKey
ALTER TABLE "Alerta" ADD CONSTRAINT "Alerta_colegioId_fkey" FOREIGN KEY ("colegioId") REFERENCES "Colegio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertaDestinatario" ADD CONSTRAINT "AlertaDestinatario_alertaId_fkey" FOREIGN KEY ("alertaId") REFERENCES "Alerta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertaDestinatario" ADD CONSTRAINT "AlertaDestinatario_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
