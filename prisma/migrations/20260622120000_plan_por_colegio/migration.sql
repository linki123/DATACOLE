-- AlterTable
ALTER TABLE "PlanInduccion" ADD COLUMN "descripcion" TEXT;

-- CreateIndex
-- Garantía: un solo plan ACTIVO (vigente) por colegio.
CREATE UNIQUE INDEX "PlanRecuperacion_colegio_vigente_unico" ON "PlanRecuperacion"("colegioId") WHERE ("vigente" = true);
