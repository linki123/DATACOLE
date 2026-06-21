-- CreateIndex
CREATE UNIQUE INDEX "AsignacionColegio_colegio_activa_unica" ON "AsignacionColegio"("colegioId") WHERE ("activo" = true AND "deletedAt" IS NULL);
