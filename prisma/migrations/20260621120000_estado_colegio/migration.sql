-- DropIndex
DROP INDEX "Colegio_estado_idx";

-- AlterTable
ALTER TABLE "Colegio" DROP COLUMN "estado",
ADD COLUMN     "estadoId" TEXT;

-- CreateTable
CREATE TABLE "EstadoColegio" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "EstadoColegio_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EstadoColegio_code_key" ON "EstadoColegio"("code");

-- CreateIndex
CREATE INDEX "EstadoColegio_activo_idx" ON "EstadoColegio"("activo");

-- CreateIndex
CREATE INDEX "EstadoColegio_deletedAt_idx" ON "EstadoColegio"("deletedAt");

-- CreateIndex
CREATE INDEX "Colegio_estadoId_idx" ON "Colegio"("estadoId");

-- CreateIndex
CREATE INDEX "Colegio_ciudad_idx" ON "Colegio"("ciudad");

-- AddForeignKey
ALTER TABLE "Colegio" ADD CONSTRAINT "Colegio_estadoId_fkey" FOREIGN KEY ("estadoId") REFERENCES "EstadoColegio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
