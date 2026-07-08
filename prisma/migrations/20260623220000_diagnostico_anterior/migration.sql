-- Corrección del flujo de diagnósticos: relación opcional al diagnóstico base. Aditivo.
ALTER TABLE "Diagnostico" ADD COLUMN "diagnosticoAnteriorId" TEXT;
CREATE INDEX "Diagnostico_diagnosticoAnteriorId_idx" ON "Diagnostico"("diagnosticoAnteriorId");
