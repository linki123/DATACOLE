-- M17: confirmación y reprogramación de reuniones (aditivo, no destructivo).

-- AlterEnum (PostgreSQL 12+ permite añadir valores; no se usan en esta misma migración).
ALTER TYPE "EstadoReunion" ADD VALUE IF NOT EXISTS 'CONFIRMADA';
ALTER TYPE "EstadoReunion" ADD VALUE IF NOT EXISTS 'REPROGRAMADA';

-- AlterTable
ALTER TABLE "Reunion" ADD COLUMN "confirmadaAt" TIMESTAMP(3);
ALTER TABLE "Reunion" ADD COLUMN "confirmadaPorUserId" TEXT;
ALTER TABLE "Reunion" ADD COLUMN "observacionConfirmacion" TEXT;

-- CreateTable
CREATE TABLE "ReunionReprogramacion" (
    "id" TEXT NOT NULL,
    "reunionId" TEXT NOT NULL,
    "fechaAnterior" TIMESTAMP(3) NOT NULL,
    "fechaNueva" TIMESTAMP(3) NOT NULL,
    "motivo" TEXT,
    "reprogramadaPorUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReunionReprogramacion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReunionReprogramacion_reunionId_idx" ON "ReunionReprogramacion"("reunionId");

-- AddForeignKey
ALTER TABLE "ReunionReprogramacion" ADD CONSTRAINT "ReunionReprogramacion_reunionId_fkey" FOREIGN KEY ("reunionId") REFERENCES "Reunion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
