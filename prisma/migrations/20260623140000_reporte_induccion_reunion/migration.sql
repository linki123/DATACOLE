-- M22: trazabilidad reunión→reporte de inducción (aditivo, no destructivo).
ALTER TABLE "ReporteInduccion" ADD COLUMN "reunionId" TEXT;
CREATE INDEX "ReporteInduccion_reunionId_idx" ON "ReporteInduccion"("reunionId");
