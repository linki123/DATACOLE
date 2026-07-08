-- Ruta de Inducciones: los criterios (TareaPlan) pasan a ser una CHECKLIST.
-- Se añaden campos de checklist, se migran los datos operativos existentes y se
-- eliminan los campos operativos retirados. Idempotente. NO usar `migrate reset`.
-- El diagnóstico AD/A/B/C NO se toca.

-- 1) Nuevos campos de checklist.
ALTER TABLE "TareaPlan" ADD COLUMN IF NOT EXISTS "completado" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "TareaPlan" ADD COLUMN IF NOT EXISTS "completadaAt" TIMESTAMP(3);
ALTER TABLE "TareaPlan" ADD COLUMN IF NOT EXISTS "comentario" TEXT;
ALTER TABLE "TareaPlan" ADD COLUMN IF NOT EXISTS "ultimaEdicionAt" TIMESTAMP(3);
ALTER TABLE "TareaPlan" ADD COLUMN IF NOT EXISTS "editadoPorUserId" TEXT;

-- 2) Migración de datos (solo mientras existan las columnas operativas).
--    completado = avance>=100; comentario = observaciones; fecha/autor de última
--    edición desde updatedAt/responsableUserId solo si el criterio tuvo actividad
--    real (avance>0 u observaciones). Sin inventar fechas: vacío si no es confiable.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'TareaPlan' AND column_name = 'avance') THEN
    EXECUTE $mig$
      UPDATE "TareaPlan" SET
        "completado"      = ("avance" >= 100),
        "completadaAt"    = CASE WHEN "avance" >= 100 THEN "updatedAt" ELSE NULL END,
        "comentario"      = NULLIF(TRIM(COALESCE("observaciones", '')), ''),
        "ultimaEdicionAt" = CASE WHEN "avance" > 0 OR NULLIF(TRIM(COALESCE("observaciones", '')), '') IS NOT NULL THEN "updatedAt" ELSE NULL END,
        "editadoPorUserId"= CASE WHEN "avance" > 0 OR NULLIF(TRIM(COALESCE("observaciones", '')), '') IS NOT NULL THEN "responsableUserId" ELSE NULL END
    $mig$;
  END IF;
END $$;

-- 3) Eliminar los campos operativos retirados (incluida la FK de estadoTareaId).
DROP INDEX IF EXISTS "TareaPlan_estadoTareaId_idx";
ALTER TABLE "TareaPlan" DROP COLUMN IF EXISTS "estadoTareaId";
ALTER TABLE "TareaPlan" DROP COLUMN IF EXISTS "responsableUserId";
ALTER TABLE "TareaPlan" DROP COLUMN IF EXISTS "acuerdos";
ALTER TABLE "TareaPlan" DROP COLUMN IF EXISTS "proximaAccion";
ALTER TABLE "TareaPlan" DROP COLUMN IF EXISTS "proximaFecha";
ALTER TABLE "TareaPlan" DROP COLUMN IF EXISTS "avance";
ALTER TABLE "TareaPlan" DROP COLUMN IF EXISTS "observaciones";
