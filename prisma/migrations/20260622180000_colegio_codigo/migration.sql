-- Identificador institucional estable y único (clave de idempotencia de la importación masiva).
-- Aditivo y no destructivo: columna nullable; las filas existentes quedan con codigo = NULL.
ALTER TABLE "Colegio" ADD COLUMN "codigo" TEXT;
CREATE UNIQUE INDEX "Colegio_codigo_key" ON "Colegio"("codigo");
