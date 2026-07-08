-- M20: uso periódico de módulos por colegio + importación. Aditivo, no destructivo.

-- CreateEnum
CREATE TYPE "FuenteUsoModulo" AS ENUM ('MANUAL', 'EXCEL', 'CSV', 'INTEGRACION');
CREATE TYPE "ModoImportacionUso" AS ENUM ('PARCIAL', 'TODO_O_NADA');
CREATE TYPE "EstadoImportacionUso" AS ENUM ('BORRADOR', 'VALIDADA', 'PROCESANDO', 'COMPLETADA', 'COMPLETADA_CON_ERRORES', 'FALLIDA', 'CANCELADA');

-- CreateTable UsoModuloPeriodo
CREATE TABLE "UsoModuloPeriodo" (
    "id" TEXT NOT NULL,
    "colegioId" TEXT NOT NULL,
    "moduloId" TEXT NOT NULL,
    "moduloCode" TEXT NOT NULL,
    "moduloNombre" TEXT NOT NULL,
    "periodoInicio" TIMESTAMP(3) NOT NULL,
    "periodoFin" TIMESTAMP(3) NOT NULL,
    "anio" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "cantidadUso" INTEGER NOT NULL DEFAULT 0,
    "porcentajeUso" DOUBLE PRECISION,
    "usuariosActivos" INTEGER,
    "totalUsuarios" INTEGER,
    "fuente" "FuenteUsoModulo" NOT NULL DEFAULT 'MANUAL',
    "observacion" TEXT,
    "importacionId" TEXT,
    "creadoPorUserId" TEXT,
    "actualizadoPorUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    CONSTRAINT "UsoModuloPeriodo_pkey" PRIMARY KEY ("id")
);

-- CreateTable ImportacionUsoModulo
CREATE TABLE "ImportacionUsoModulo" (
    "id" TEXT NOT NULL,
    "archivoNombre" TEXT NOT NULL,
    "tipoArchivo" TEXT NOT NULL,
    "modo" "ModoImportacionUso" NOT NULL DEFAULT 'PARCIAL',
    "anio" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "filasTotales" INTEGER NOT NULL DEFAULT 0,
    "filasValidas" INTEGER NOT NULL DEFAULT 0,
    "filasInvalidas" INTEGER NOT NULL DEFAULT 0,
    "creados" INTEGER NOT NULL DEFAULT 0,
    "actualizados" INTEGER NOT NULL DEFAULT 0,
    "omitidos" INTEGER NOT NULL DEFAULT 0,
    "estado" "EstadoImportacionUso" NOT NULL DEFAULT 'BORRADOR',
    "creadoPorUserId" TEXT,
    "resumen" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ImportacionUsoModulo_pkey" PRIMARY KEY ("id")
);

-- CreateTable ImportacionUsoError
CREATE TABLE "ImportacionUsoError" (
    "id" TEXT NOT NULL,
    "importacionId" TEXT NOT NULL,
    "fila" INTEGER NOT NULL,
    "columna" TEXT,
    "valor" TEXT,
    "codigo" TEXT NOT NULL,
    "mensaje" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ImportacionUsoError_pkey" PRIMARY KEY ("id")
);

-- CreateTable ConfiguracionUsoModulo
CREATE TABLE "ConfiguracionUsoModulo" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL DEFAULT 'DEFAULT',
    "umbralBajoUso" INTEGER NOT NULL DEFAULT 10,
    "porcentajeMinAdopcion" DOUBLE PRECISION NOT NULL DEFAULT 30,
    "variacionIncremento" DOUBLE PRECISION NOT NULL DEFAULT 10,
    "variacionReduccion" DOUBLE PRECISION NOT NULL DEFAULT 10,
    "maxBytes" INTEGER NOT NULL DEFAULT 5242880,
    "maxFilas" INTEGER NOT NULL DEFAULT 5000,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ConfiguracionUsoModulo_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE UNIQUE INDEX "UsoModuloPeriodo_identidad" ON "UsoModuloPeriodo"("colegioId", "moduloId", "anio", "mes") WHERE "deletedAt" IS NULL;
CREATE INDEX "UsoModuloPeriodo_colegioId_anio_mes_idx" ON "UsoModuloPeriodo"("colegioId", "anio", "mes");
CREATE INDEX "UsoModuloPeriodo_moduloId_anio_mes_idx" ON "UsoModuloPeriodo"("moduloId", "anio", "mes");
CREATE INDEX "UsoModuloPeriodo_anio_mes_idx" ON "UsoModuloPeriodo"("anio", "mes");
CREATE INDEX "UsoModuloPeriodo_importacionId_idx" ON "UsoModuloPeriodo"("importacionId");
CREATE INDEX "UsoModuloPeriodo_deletedAt_idx" ON "UsoModuloPeriodo"("deletedAt");

CREATE INDEX "ImportacionUsoModulo_estado_idx" ON "ImportacionUsoModulo"("estado");
CREATE INDEX "ImportacionUsoModulo_createdAt_idx" ON "ImportacionUsoModulo"("createdAt");
CREATE INDEX "ImportacionUsoError_importacionId_idx" ON "ImportacionUsoError"("importacionId");
CREATE UNIQUE INDEX "ConfiguracionUsoModulo_code_key" ON "ConfiguracionUsoModulo"("code");

-- AddForeignKey
ALTER TABLE "ImportacionUsoError" ADD CONSTRAINT "ImportacionUsoError_importacionId_fkey" FOREIGN KEY ("importacionId") REFERENCES "ImportacionUsoModulo"("id") ON DELETE CASCADE ON UPDATE CASCADE;
