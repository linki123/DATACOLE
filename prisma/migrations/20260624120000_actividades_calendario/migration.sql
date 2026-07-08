-- Calendario operativo: pendientes/tareas genéricas con asignación normalizada por
-- asesor (estado individual) + configuración dedicada del umbral de cumplimiento. Aditivo.

CREATE TYPE "EstadoActividad" AS ENUM ('PENDIENTE', 'REALIZADA', 'CANCELADA', 'REPROGRAMADA');
CREATE TYPE "PrioridadActividad" AS ENUM ('BAJA', 'MEDIA', 'ALTA');

-- ActividadPendiente
CREATE TABLE "ActividadPendiente" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "descripcion" TEXT,
    "colegioId" TEXT,
    "prioridad" "PrioridadActividad" NOT NULL DEFAULT 'MEDIA',
    "ubicacionEnlace" TEXT,
    "recordatorioMinutos" INTEGER,
    "fechaProgramada" TIMESTAMP(3) NOT NULL,
    "fin" TIMESTAMP(3),
    "fechaProgramadaAnterior" TIMESTAMP(3),
    "creadorUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    CONSTRAINT "ActividadPendiente_pkey" PRIMARY KEY ("id")
);

-- ActividadAsignacion
CREATE TABLE "ActividadAsignacion" (
    "id" TEXT NOT NULL,
    "actividadId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "estado" "EstadoActividad" NOT NULL DEFAULT 'PENDIENTE',
    "completadaAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ActividadAsignacion_pkey" PRIMARY KEY ("id")
);

-- ActividadInduccion
CREATE TABLE "ActividadInduccion" (
    "id" TEXT NOT NULL,
    "actividadId" TEXT NOT NULL,
    "planInduccionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ActividadInduccion_pkey" PRIMARY KEY ("id")
);

-- ConfiguracionCumplimiento
CREATE TABLE "ConfiguracionCumplimiento" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL DEFAULT 'DEFAULT',
    "umbralDiario" INTEGER NOT NULL DEFAULT 4,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ConfiguracionCumplimiento_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE INDEX "ActividadPendiente_colegioId_idx" ON "ActividadPendiente"("colegioId");
CREATE INDEX "ActividadPendiente_creadorUserId_idx" ON "ActividadPendiente"("creadorUserId");
CREATE INDEX "ActividadPendiente_fechaProgramada_idx" ON "ActividadPendiente"("fechaProgramada");
CREATE INDEX "ActividadPendiente_deletedAt_idx" ON "ActividadPendiente"("deletedAt");

CREATE UNIQUE INDEX "ActividadAsignacion_actividadId_userId_key" ON "ActividadAsignacion"("actividadId", "userId");
CREATE INDEX "ActividadAsignacion_userId_estado_idx" ON "ActividadAsignacion"("userId", "estado");
CREATE INDEX "ActividadAsignacion_actividadId_idx" ON "ActividadAsignacion"("actividadId");

CREATE UNIQUE INDEX "ActividadInduccion_actividadId_planInduccionId_key" ON "ActividadInduccion"("actividadId", "planInduccionId");
CREATE INDEX "ActividadInduccion_planInduccionId_idx" ON "ActividadInduccion"("planInduccionId");

CREATE UNIQUE INDEX "ConfiguracionCumplimiento_code_key" ON "ConfiguracionCumplimiento"("code");

-- Foreign keys
ALTER TABLE "ActividadAsignacion" ADD CONSTRAINT "ActividadAsignacion_actividadId_fkey" FOREIGN KEY ("actividadId") REFERENCES "ActividadPendiente"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ActividadInduccion" ADD CONSTRAINT "ActividadInduccion_actividadId_fkey" FOREIGN KEY ("actividadId") REFERENCES "ActividadPendiente"("id") ON DELETE CASCADE ON UPDATE CASCADE;
