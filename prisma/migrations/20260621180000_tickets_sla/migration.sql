-- CreateEnum
CREATE TYPE "EstadoTicket" AS ENUM ('ABIERTO', 'ASIGNADO', 'EN_PROGRESO', 'RESUELTO', 'CERRADO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "TipoEventoTicket" AS ENUM ('COMENTARIO', 'CAMBIO_ESTADO', 'ASIGNACION', 'CAMBIO_PRIORIDAD', 'CAMBIO_CATEGORIA', 'PRIMERA_RESPUESTA', 'RESOLUCION', 'CIERRE', 'REAPERTURA', 'CANCELACION');

-- AlterTable
ALTER TABLE "Acuerdo" ADD COLUMN     "prioridadId" TEXT;

-- CreateTable
CREATE TABLE "CategoriaTicket" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "CategoriaTicket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Prioridad" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "nivel" INTEGER NOT NULL DEFAULT 0,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Prioridad_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SlaPolicy" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "categoriaId" TEXT,
    "prioridadId" TEXT,
    "primeraRespuestaHoras" INTEGER,
    "resolucionHoras" INTEGER NOT NULL,
    "proximoAVencerHoras" INTEGER NOT NULL DEFAULT 4,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "SlaPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ticket" (
    "id" TEXT NOT NULL,
    "colegioId" TEXT NOT NULL,
    "acuerdoId" TEXT,
    "creadoPorUserId" TEXT,
    "asignadoUserId" TEXT,
    "categoriaId" TEXT,
    "prioridadId" TEXT,
    "slaPolicyId" TEXT,
    "asunto" TEXT NOT NULL,
    "descripcion" TEXT,
    "estado" "EstadoTicket" NOT NULL DEFAULT 'ABIERTO',
    "fechaAsignacion" TIMESTAMP(3),
    "fechaPrimeraRespuesta" TIMESTAMP(3),
    "fechaResolucion" TIMESTAMP(3),
    "fechaCierre" TIMESTAMP(3),
    "fechaCancelacion" TIMESTAMP(3),
    "fechaLimite" TIMESTAMP(3) NOT NULL,
    "fechaLimitePrimeraRespuesta" TIMESTAMP(3),
    "slaSnapshot" JSONB NOT NULL,
    "resueltoPorUserId" TEXT,
    "cerradoPorUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Ticket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TicketEvento" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "autorUserId" TEXT,
    "autorNombre" TEXT,
    "tipo" "TipoEventoTicket" NOT NULL,
    "comentario" TEXT,
    "snapshotAntes" JSONB,
    "snapshotDespues" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TicketEvento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TicketAdjunto" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "eventoId" TEXT,
    "tipo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipoMime" TEXT,
    "tamanoBytes" INTEGER,
    "storageKey" TEXT,
    "urlExterna" TEXT,
    "subidoPorUserId" TEXT,
    "subidoPorNombre" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "TicketAdjunto_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CategoriaTicket_code_key" ON "CategoriaTicket"("code");

-- CreateIndex
CREATE INDEX "CategoriaTicket_activo_idx" ON "CategoriaTicket"("activo");

-- CreateIndex
CREATE INDEX "CategoriaTicket_deletedAt_idx" ON "CategoriaTicket"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Prioridad_code_key" ON "Prioridad"("code");

-- CreateIndex
CREATE INDEX "Prioridad_activo_idx" ON "Prioridad"("activo");

-- CreateIndex
CREATE INDEX "Prioridad_deletedAt_idx" ON "Prioridad"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "SlaPolicy_code_key" ON "SlaPolicy"("code");

-- CreateIndex
CREATE INDEX "SlaPolicy_activo_idx" ON "SlaPolicy"("activo");

-- CreateIndex
CREATE INDEX "SlaPolicy_deletedAt_idx" ON "SlaPolicy"("deletedAt");

-- CreateIndex
CREATE INDEX "Ticket_colegioId_idx" ON "Ticket"("colegioId");

-- CreateIndex
CREATE INDEX "Ticket_estado_idx" ON "Ticket"("estado");

-- CreateIndex
CREATE INDEX "Ticket_asignadoUserId_idx" ON "Ticket"("asignadoUserId");

-- CreateIndex
CREATE INDEX "Ticket_prioridadId_idx" ON "Ticket"("prioridadId");

-- CreateIndex
CREATE INDEX "Ticket_categoriaId_idx" ON "Ticket"("categoriaId");

-- CreateIndex
CREATE INDEX "Ticket_fechaLimite_idx" ON "Ticket"("fechaLimite");

-- CreateIndex
CREATE INDEX "Ticket_deletedAt_idx" ON "Ticket"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Ticket_acuerdo_unico" ON "Ticket"("acuerdoId") WHERE ("deletedAt" IS NULL);

-- CreateIndex
CREATE INDEX "TicketEvento_ticketId_idx" ON "TicketEvento"("ticketId");

-- CreateIndex
CREATE INDEX "TicketEvento_createdAt_idx" ON "TicketEvento"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "TicketAdjunto_storageKey_key" ON "TicketAdjunto"("storageKey");

-- CreateIndex
CREATE INDEX "TicketAdjunto_ticketId_idx" ON "TicketAdjunto"("ticketId");

-- CreateIndex
CREATE INDEX "TicketAdjunto_deletedAt_idx" ON "TicketAdjunto"("deletedAt");

-- AddForeignKey
ALTER TABLE "Acuerdo" ADD CONSTRAINT "Acuerdo_prioridadId_fkey" FOREIGN KEY ("prioridadId") REFERENCES "Prioridad"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlaPolicy" ADD CONSTRAINT "SlaPolicy_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "CategoriaTicket"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlaPolicy" ADD CONSTRAINT "SlaPolicy_prioridadId_fkey" FOREIGN KEY ("prioridadId") REFERENCES "Prioridad"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_colegioId_fkey" FOREIGN KEY ("colegioId") REFERENCES "Colegio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_acuerdoId_fkey" FOREIGN KEY ("acuerdoId") REFERENCES "Acuerdo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_creadoPorUserId_fkey" FOREIGN KEY ("creadoPorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_asignadoUserId_fkey" FOREIGN KEY ("asignadoUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_resueltoPorUserId_fkey" FOREIGN KEY ("resueltoPorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_cerradoPorUserId_fkey" FOREIGN KEY ("cerradoPorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "CategoriaTicket"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_prioridadId_fkey" FOREIGN KEY ("prioridadId") REFERENCES "Prioridad"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_slaPolicyId_fkey" FOREIGN KEY ("slaPolicyId") REFERENCES "SlaPolicy"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketEvento" ADD CONSTRAINT "TicketEvento_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "Ticket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketEvento" ADD CONSTRAINT "TicketEvento_autorUserId_fkey" FOREIGN KEY ("autorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketAdjunto" ADD CONSTRAINT "TicketAdjunto_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "Ticket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketAdjunto" ADD CONSTRAINT "TicketAdjunto_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "TicketEvento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketAdjunto" ADD CONSTRAINT "TicketAdjunto_subidoPorUserId_fkey" FOREIGN KEY ("subidoPorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
