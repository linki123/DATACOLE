-- CreateEnum
CREATE TYPE "EstadoReunion" AS ENUM ('PROGRAMADA', 'REALIZADA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "EstadoAcuerdo" AS ENUM ('PENDIENTE', 'EN_PROGRESO', 'CUMPLIDO', 'CANCELADO');

-- CreateTable
CREATE TABLE "TipoContacto" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "TipoContacto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModalidadReunion" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "requiereUbicacion" BOOLEAN NOT NULL DEFAULT false,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "ModalidadReunion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contacto" (
    "id" TEXT NOT NULL,
    "colegioId" TEXT NOT NULL,
    "tipoContactoId" TEXT,
    "nombres" TEXT NOT NULL,
    "apellidos" TEXT NOT NULL,
    "cargo" TEXT,
    "telefono" TEXT,
    "email" TEXT,
    "esPrincipal" BOOLEAN NOT NULL DEFAULT false,
    "observaciones" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Contacto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reunion" (
    "id" TEXT NOT NULL,
    "colegioId" TEXT NOT NULL,
    "responsableUserId" TEXT,
    "modalidadId" TEXT,
    "fecha" TIMESTAMP(3) NOT NULL,
    "asunto" TEXT NOT NULL,
    "descripcion" TEXT,
    "estado" "EstadoReunion" NOT NULL DEFAULT 'PROGRAMADA',
    "resultado" TEXT,
    "ubicacionEnlace" TEXT,
    "proximaFecha" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Reunion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReunionUsuario" (
    "id" TEXT NOT NULL,
    "reunionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReunionUsuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReunionContacto" (
    "id" TEXT NOT NULL,
    "reunionId" TEXT NOT NULL,
    "contactoId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReunionContacto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Acuerdo" (
    "id" TEXT NOT NULL,
    "reunionId" TEXT NOT NULL,
    "colegioId" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "responsableUserId" TEXT,
    "fechaLimite" TIMESTAMP(3),
    "estado" "EstadoAcuerdo" NOT NULL DEFAULT 'PENDIENTE',
    "requiereTicket" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Acuerdo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TipoContacto_code_key" ON "TipoContacto"("code");

-- CreateIndex
CREATE INDEX "TipoContacto_activo_idx" ON "TipoContacto"("activo");

-- CreateIndex
CREATE INDEX "TipoContacto_deletedAt_idx" ON "TipoContacto"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ModalidadReunion_code_key" ON "ModalidadReunion"("code");

-- CreateIndex
CREATE INDEX "ModalidadReunion_activo_idx" ON "ModalidadReunion"("activo");

-- CreateIndex
CREATE INDEX "ModalidadReunion_deletedAt_idx" ON "ModalidadReunion"("deletedAt");

-- CreateIndex
CREATE INDEX "Contacto_colegioId_idx" ON "Contacto"("colegioId");

-- CreateIndex
CREATE INDEX "Contacto_activo_idx" ON "Contacto"("activo");

-- CreateIndex
CREATE INDEX "Contacto_deletedAt_idx" ON "Contacto"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Contacto_principal_unico" ON "Contacto"("colegioId") WHERE ("esPrincipal" = true AND "activo" = true AND "deletedAt" IS NULL);

-- CreateIndex
CREATE INDEX "Reunion_colegioId_idx" ON "Reunion"("colegioId");

-- CreateIndex
CREATE INDEX "Reunion_estado_idx" ON "Reunion"("estado");

-- CreateIndex
CREATE INDEX "Reunion_fecha_idx" ON "Reunion"("fecha");

-- CreateIndex
CREATE INDEX "Reunion_proximaFecha_idx" ON "Reunion"("proximaFecha");

-- CreateIndex
CREATE INDEX "Reunion_deletedAt_idx" ON "Reunion"("deletedAt");

-- CreateIndex
CREATE INDEX "ReunionUsuario_userId_idx" ON "ReunionUsuario"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ReunionUsuario_reunionId_userId_key" ON "ReunionUsuario"("reunionId", "userId");

-- CreateIndex
CREATE INDEX "ReunionContacto_contactoId_idx" ON "ReunionContacto"("contactoId");

-- CreateIndex
CREATE UNIQUE INDEX "ReunionContacto_reunionId_contactoId_key" ON "ReunionContacto"("reunionId", "contactoId");

-- CreateIndex
CREATE INDEX "Acuerdo_reunionId_idx" ON "Acuerdo"("reunionId");

-- CreateIndex
CREATE INDEX "Acuerdo_colegioId_idx" ON "Acuerdo"("colegioId");

-- CreateIndex
CREATE INDEX "Acuerdo_estado_idx" ON "Acuerdo"("estado");

-- CreateIndex
CREATE INDEX "Acuerdo_deletedAt_idx" ON "Acuerdo"("deletedAt");

-- AddForeignKey
ALTER TABLE "Contacto" ADD CONSTRAINT "Contacto_colegioId_fkey" FOREIGN KEY ("colegioId") REFERENCES "Colegio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contacto" ADD CONSTRAINT "Contacto_tipoContactoId_fkey" FOREIGN KEY ("tipoContactoId") REFERENCES "TipoContacto"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reunion" ADD CONSTRAINT "Reunion_colegioId_fkey" FOREIGN KEY ("colegioId") REFERENCES "Colegio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reunion" ADD CONSTRAINT "Reunion_responsableUserId_fkey" FOREIGN KEY ("responsableUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reunion" ADD CONSTRAINT "Reunion_modalidadId_fkey" FOREIGN KEY ("modalidadId") REFERENCES "ModalidadReunion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReunionUsuario" ADD CONSTRAINT "ReunionUsuario_reunionId_fkey" FOREIGN KEY ("reunionId") REFERENCES "Reunion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReunionUsuario" ADD CONSTRAINT "ReunionUsuario_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReunionContacto" ADD CONSTRAINT "ReunionContacto_reunionId_fkey" FOREIGN KEY ("reunionId") REFERENCES "Reunion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReunionContacto" ADD CONSTRAINT "ReunionContacto_contactoId_fkey" FOREIGN KEY ("contactoId") REFERENCES "Contacto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Acuerdo" ADD CONSTRAINT "Acuerdo_reunionId_fkey" FOREIGN KEY ("reunionId") REFERENCES "Reunion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Acuerdo" ADD CONSTRAINT "Acuerdo_colegioId_fkey" FOREIGN KEY ("colegioId") REFERENCES "Colegio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Acuerdo" ADD CONSTRAINT "Acuerdo_responsableUserId_fkey" FOREIGN KEY ("responsableUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
