-- AlterTable: el plan ya no depende de un diagnóstico (se crea al registrar el colegio).
ALTER TABLE "PlanRecuperacion" ALTER COLUMN "diagnosticoId" DROP NOT NULL;
