-- Calendario: fecha real de realización (separada de la programada) y agrupación de
-- asignaciones múltiples (jefatura). Aditivo.
ALTER TABLE "Reunion" ADD COLUMN "realizadaAt" TIMESTAMP(3);
ALTER TABLE "Reunion" ADD COLUMN "grupoCalendarioId" TEXT;

CREATE INDEX "Reunion_realizadaAt_idx" ON "Reunion"("realizadaAt");
CREATE INDEX "Reunion_grupoCalendarioId_idx" ON "Reunion"("grupoCalendarioId");
