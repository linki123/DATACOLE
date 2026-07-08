-- M21: llamadas de coordinación de inducciones + relación normalizada reunión↔inducción.
-- Aditivo y no destructivo. Compatible con reuniones existentes (esLlamada=false por defecto).

-- CreateEnum
CREATE TYPE "ResultadoLlamada" AS ENUM ('SIN_RESPUESTA', 'CONTACTO_EFECTIVO', 'VOLVER_A_LLAMAR', 'REUNION_AGENDADA', 'NO_DESEA_REUNION', 'CONTACTO_INCORRECTO', 'OTRO');

-- AlterTable
ALTER TABLE "Reunion" ADD COLUMN "esLlamada" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Reunion" ADD COLUMN "llamadaResultado" "ResultadoLlamada";
ALTER TABLE "Reunion" ADD COLUMN "planId" TEXT;
ALTER TABLE "Reunion" ADD COLUMN "contactoId" TEXT;
ALTER TABLE "Reunion" ADD COLUMN "origenLlamadaId" TEXT;

-- CreateTable
CREATE TABLE "ReunionInduccion" (
    "id" TEXT NOT NULL,
    "reunionId" TEXT NOT NULL,
    "planInduccionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReunionInduccion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Reunion_esLlamada_idx" ON "Reunion"("esLlamada");
CREATE INDEX "Reunion_planId_idx" ON "Reunion"("planId");
CREATE UNIQUE INDEX "ReunionInduccion_reunionId_planInduccionId_key" ON "ReunionInduccion"("reunionId", "planInduccionId");
CREATE INDEX "ReunionInduccion_planInduccionId_idx" ON "ReunionInduccion"("planInduccionId");

-- AddForeignKey
ALTER TABLE "Reunion" ADD CONSTRAINT "Reunion_origenLlamadaId_fkey" FOREIGN KEY ("origenLlamadaId") REFERENCES "Reunion"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ReunionInduccion" ADD CONSTRAINT "ReunionInduccion_reunionId_fkey" FOREIGN KEY ("reunionId") REFERENCES "Reunion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReunionInduccion" ADD CONSTRAINT "ReunionInduccion_planInduccionId_fkey" FOREIGN KEY ("planInduccionId") REFERENCES "PlanInduccion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
