-- M18: entregables (videos, manuales, guías, reportes, otros). Aditivo, no destructivo.

-- CreateEnum
CREATE TYPE "EntregableTipo" AS ENUM ('VIDEO', 'MANUAL', 'GUIA', 'REPORTE', 'OTRO');
CREATE TYPE "EntregableEstado" AS ENUM ('BORRADOR', 'PUBLICADO', 'ARCHIVADO');

-- CreateTable
CREATE TABLE "Entregable" (
    "id" TEXT NOT NULL,
    "tipo" "EntregableTipo" NOT NULL,
    "titulo" TEXT NOT NULL,
    "descripcion" TEXT,
    "autorUserId" TEXT,
    "moduloId" TEXT,
    "colegioId" TEXT,
    "url" TEXT,
    "evidenciaUrl" TEXT,
    "estado" "EntregableEstado" NOT NULL DEFAULT 'PUBLICADO',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    CONSTRAINT "Entregable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EntregableRevision" (
    "id" TEXT NOT NULL,
    "entregableId" TEXT NOT NULL,
    "autorUserId" TEXT,
    "nota" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EntregableRevision_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Entregable_url_unico" ON "Entregable"("url") WHERE "deletedAt" IS NULL;
CREATE INDEX "Entregable_autorUserId_idx" ON "Entregable"("autorUserId");
CREATE INDEX "Entregable_tipo_idx" ON "Entregable"("tipo");
CREATE INDEX "Entregable_deletedAt_idx" ON "Entregable"("deletedAt");
CREATE INDEX "Entregable_createdAt_idx" ON "Entregable"("createdAt");
CREATE INDEX "EntregableRevision_entregableId_idx" ON "EntregableRevision"("entregableId");
CREATE INDEX "EntregableRevision_createdAt_idx" ON "EntregableRevision"("createdAt");

-- AddForeignKey
ALTER TABLE "EntregableRevision" ADD CONSTRAINT "EntregableRevision_entregableId_fkey" FOREIGN KEY ("entregableId") REFERENCES "Entregable"("id") ON DELETE CASCADE ON UPDATE CASCADE;
