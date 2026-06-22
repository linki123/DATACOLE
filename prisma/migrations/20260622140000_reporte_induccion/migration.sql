-- CreateEnum
CREATE TYPE "EstadoReporteInduccion" AS ENUM ('EN_PROGRESO', 'CERRADO');

-- CreateTable
CREATE TABLE "ReporteInduccion" (
    "id" TEXT NOT NULL,
    "planInduccionId" TEXT NOT NULL,
    "responsableUserId" TEXT,
    "registroHelpdesk" TEXT,
    "capturaUrl" TEXT,
    "grabacionUrl" TEXT,
    "acuerdosCierre" TEXT,
    "proximaAccion" TEXT,
    "proximaFecha" TIMESTAMP(3),
    "observaciones" TEXT,
    "estado" "EstadoReporteInduccion" NOT NULL DEFAULT 'EN_PROGRESO',
    "creadoPorUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "ReporteInduccion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReporteInduccion_planInduccionId_createdAt_idx" ON "ReporteInduccion"("planInduccionId", "createdAt");

-- CreateIndex
CREATE INDEX "ReporteInduccion_deletedAt_idx" ON "ReporteInduccion"("deletedAt");

-- AddForeignKey
ALTER TABLE "ReporteInduccion" ADD CONSTRAINT "ReporteInduccion_planInduccionId_fkey" FOREIGN KEY ("planInduccionId") REFERENCES "PlanInduccion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
