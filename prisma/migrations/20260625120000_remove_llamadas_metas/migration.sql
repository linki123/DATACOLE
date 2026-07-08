-- Eliminación de "llamadas" y de metas retiradas. Idempotente (guardas dinámicas + IF EXISTS),
-- atómica (una transacción). NO toca reuniones normales (esLlamada=false), colegios, diagnósticos
-- ni inducciones; las auditorías son inmutables (política del proyecto) y se conservan.

-- 1) Limpieza de DATOS de llamadas (solo si la columna esLlamada aún existe → re-ejecutable).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'Reunion' AND column_name = 'esLlamada') THEN
    -- Alertas asociadas a una llamada (cascade elimina sus destinatarios).
    EXECUTE 'DELETE FROM "Alerta" WHERE "entidadTipo" = ''REUNION'' AND "entidadId" IN (SELECT id FROM "Reunion" WHERE "esLlamada" = true)';
    -- Reportes de inducción que apuntaban a una llamada: se conserva el reporte, se quita la referencia.
    EXECUTE 'UPDATE "ReporteInduccion" SET "reunionId" = NULL WHERE "reunionId" IN (SELECT id FROM "Reunion" WHERE "esLlamada" = true)';
    -- Acuerdos de llamadas (relación Restrict: deben borrarse antes que la reunión).
    EXECUTE 'DELETE FROM "Acuerdo" WHERE "reunionId" IN (SELECT id FROM "Reunion" WHERE "esLlamada" = true)';
    -- Reuniones normales cuya trazabilidad apuntaba a una llamada: se conserva la reunión, origen a NULL.
    EXECUTE 'UPDATE "Reunion" SET "origenLlamadaId" = NULL WHERE "origenLlamadaId" IN (SELECT id FROM "Reunion" WHERE "esLlamada" = true)';
    -- Llamadas (cascade elimina ReunionInduccion, ReunionReprogramacion, ReunionUsuario, ReunionContacto).
    EXECUTE 'DELETE FROM "Reunion" WHERE "esLlamada" = true';
  END IF;
END $$;

-- 2) Metas retiradas + sus snapshots históricos (por código estable). Idempotente.
DELETE FROM "MetaPeriodoSnapshot" WHERE "metaCode" IN ('CUENTAS_CONTACTADAS', 'REUNIONES_REALIZADAS', 'COMPROMISOS_REGISTRADOS', 'LLAMADAS_REGISTRADAS', 'LLAMADAS_EFECTIVAS');
DELETE FROM "Meta" WHERE "code" IN ('CUENTAS_CONTACTADAS', 'REUNIONES_REALIZADAS', 'COMPROMISOS_REGISTRADOS', 'LLAMADAS_REGISTRADAS', 'LLAMADAS_EFECTIVAS');

-- 3) Esquema: eliminar columnas/índices/tipo de llamada ya sin uso. Idempotente.
DROP INDEX IF EXISTS "Reunion_esLlamada_idx";
DROP INDEX IF EXISTS "Reunion_planId_idx";
ALTER TABLE "Reunion" DROP CONSTRAINT IF EXISTS "Reunion_origenLlamadaId_fkey";
ALTER TABLE "Reunion" DROP COLUMN IF EXISTS "esLlamada";
ALTER TABLE "Reunion" DROP COLUMN IF EXISTS "llamadaResultado";
ALTER TABLE "Reunion" DROP COLUMN IF EXISTS "planId";
ALTER TABLE "Reunion" DROP COLUMN IF EXISTS "contactoId";
ALTER TABLE "Reunion" DROP COLUMN IF EXISTS "origenLlamadaId";
DROP TYPE IF EXISTS "ResultadoLlamada";
