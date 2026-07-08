-- M19: consultas, incidencias y bloqueos (flujo Consulta→Incidencia→Ticket). Aditivo, no destructivo.

-- CreateEnum
CREATE TYPE "EstadoConsulta" AS ENUM ('NUEVA', 'EN_REVISION', 'REQUIERE_INFORMACION', 'RESUELTA', 'CONVERTIDA_INCIDENCIA', 'CANCELADA');
CREATE TYPE "EstadoIncidencia" AS ENUM ('NUEVA', 'EN_ANALISIS', 'REQUIERE_INFORMACION', 'DERIVADA', 'TICKET_GENERADO', 'RESUELTA', 'CANCELADA');
CREATE TYPE "EstadoBloqueo" AS ENUM ('ABIERTO', 'EN_SEGUIMIENTO', 'REPORTADO', 'RESUELTO', 'CANCELADO');

-- AlterTable (trazabilidad Incidencia→Ticket)
ALTER TABLE "Ticket" ADD COLUMN "incidenciaId" TEXT;

-- CreateTable Consulta
CREATE TABLE "Consulta" (
    "id" TEXT NOT NULL,
    "numero" SERIAL NOT NULL,
    "colegioId" TEXT NOT NULL,
    "asesorUserId" TEXT,
    "solicitante" TEXT,
    "moduloId" TEXT,
    "planInduccionId" TEXT,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "canal" TEXT,
    "asunto" TEXT NOT NULL,
    "descripcion" TEXT,
    "descartes" TEXT,
    "resultado" TEXT,
    "solucion" TEXT,
    "estado" "EstadoConsulta" NOT NULL DEFAULT 'NUEVA',
    "proximaAccion" TEXT,
    "proximaFecha" TIMESTAMP(3),
    "resueltaAt" TIMESTAMP(3),
    "evidenciaUrl" TEXT,
    "incidenciaId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    CONSTRAINT "Consulta_pkey" PRIMARY KEY ("id")
);

-- CreateTable Incidencia
CREATE TABLE "Incidencia" (
    "id" TEXT NOT NULL,
    "numero" SERIAL NOT NULL,
    "consultaId" TEXT,
    "colegioId" TEXT NOT NULL,
    "asesorUserId" TEXT,
    "solicitante" TEXT,
    "moduloId" TEXT,
    "planInduccionId" TEXT,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "descripcion" TEXT NOT NULL,
    "pasos" TEXT,
    "resultadoEsperado" TEXT,
    "resultadoActual" TEXT,
    "descartes" TEXT,
    "impacto" TEXT,
    "prioridadId" TEXT,
    "estado" "EstadoIncidencia" NOT NULL DEFAULT 'NUEVA',
    "proximaAccion" TEXT,
    "proximaFecha" TIMESTAMP(3),
    "evidenciaUrl" TEXT,
    "ticketId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    CONSTRAINT "Incidencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable Bloqueo
CREATE TABLE "Bloqueo" (
    "id" TEXT NOT NULL,
    "numero" SERIAL NOT NULL,
    "colegioId" TEXT NOT NULL,
    "asesorUserId" TEXT,
    "consultaId" TEXT,
    "incidenciaId" TEXT,
    "ticketId" TEXT,
    "planInduccionId" TEXT,
    "descripcion" TEXT NOT NULL,
    "causa" TEXT,
    "impacto" TEXT,
    "prioridadId" TEXT,
    "responsableUserId" TEXT,
    "estado" "EstadoBloqueo" NOT NULL DEFAULT 'ABIERTO',
    "fechaDeteccion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fechaCompromiso" TIMESTAMP(3),
    "fechaResolucion" TIMESTAMP(3),
    "resolucion" TEXT,
    "reportadoAJefatura" BOOLEAN NOT NULL DEFAULT false,
    "destinatarioUserId" TEXT,
    "reportadoAt" TIMESTAMP(3),
    "evidenciaUrl" TEXT,
    "proximaAccion" TEXT,
    "proximaFecha" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    CONSTRAINT "Bloqueo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Consulta_numero_key" ON "Consulta"("numero");
CREATE INDEX "Consulta_colegioId_idx" ON "Consulta"("colegioId");
CREATE INDEX "Consulta_asesorUserId_idx" ON "Consulta"("asesorUserId");
CREATE INDEX "Consulta_estado_idx" ON "Consulta"("estado");
CREATE INDEX "Consulta_planInduccionId_idx" ON "Consulta"("planInduccionId");
CREATE INDEX "Consulta_createdAt_idx" ON "Consulta"("createdAt");
CREATE INDEX "Consulta_deletedAt_idx" ON "Consulta"("deletedAt");

CREATE UNIQUE INDEX "Incidencia_numero_key" ON "Incidencia"("numero");
CREATE UNIQUE INDEX "Incidencia_consulta_unica" ON "Incidencia"("consultaId") WHERE "deletedAt" IS NULL;
CREATE INDEX "Incidencia_colegioId_idx" ON "Incidencia"("colegioId");
CREATE INDEX "Incidencia_asesorUserId_idx" ON "Incidencia"("asesorUserId");
CREATE INDEX "Incidencia_estado_idx" ON "Incidencia"("estado");
CREATE INDEX "Incidencia_planInduccionId_idx" ON "Incidencia"("planInduccionId");
CREATE INDEX "Incidencia_createdAt_idx" ON "Incidencia"("createdAt");
CREATE INDEX "Incidencia_deletedAt_idx" ON "Incidencia"("deletedAt");

CREATE UNIQUE INDEX "Bloqueo_numero_key" ON "Bloqueo"("numero");
CREATE INDEX "Bloqueo_colegioId_idx" ON "Bloqueo"("colegioId");
CREATE INDEX "Bloqueo_asesorUserId_idx" ON "Bloqueo"("asesorUserId");
CREATE INDEX "Bloqueo_estado_idx" ON "Bloqueo"("estado");
CREATE INDEX "Bloqueo_reportadoAJefatura_idx" ON "Bloqueo"("reportadoAJefatura");
CREATE INDEX "Bloqueo_planInduccionId_idx" ON "Bloqueo"("planInduccionId");
CREATE INDEX "Bloqueo_createdAt_idx" ON "Bloqueo"("createdAt");
CREATE INDEX "Bloqueo_deletedAt_idx" ON "Bloqueo"("deletedAt");

CREATE UNIQUE INDEX "Ticket_incidencia_unico" ON "Ticket"("incidenciaId") WHERE "deletedAt" IS NULL;
CREATE INDEX "Ticket_incidenciaId_idx" ON "Ticket"("incidenciaId");
