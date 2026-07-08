-- Los criterios de inducción pasaron a ser una checklist SIN fechas: las alertas
-- TAREA_PROXIMA/TAREA_VENCIDA ya no tienen fuente. Se borran sus datos y se reduce el
-- enum TipoAlerta. Idempotente. NO usar `migrate reset`.

-- 1) Borrar datos de alertas de los tipos retirados (destinatarios → alertas → reglas).
DELETE FROM "AlertaDestinatario" WHERE "alertaId" IN (
  SELECT id FROM "Alerta" WHERE "tipo"::text IN ('TAREA_PROXIMA','TAREA_VENCIDA')
);
DELETE FROM "Alerta" WHERE "tipo"::text IN ('TAREA_PROXIMA','TAREA_VENCIDA');
DELETE FROM "ReglaAlerta" WHERE "tipo"::text IN ('TAREA_PROXIMA','TAREA_VENCIDA');

-- 2) Reducir el enum TipoAlerta (quitar TAREA_PROXIMA/TAREA_VENCIDA). Recreación segura.
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'TipoAlerta' AND e.enumlabel = 'TAREA_VENCIDA'
  ) THEN
    ALTER TYPE "TipoAlerta" RENAME TO "TipoAlerta_old";
    CREATE TYPE "TipoAlerta" AS ENUM (
      'REUNION_PROXIMA','SEGUIMIENTO_VENCIDO','ACUERDO_PROXIMO','ACUERDO_VENCIDO','PLAN_ATRASADO','USO_BAJO','USO_REDUCCION'
    );
    ALTER TABLE "Alerta" ALTER COLUMN "tipo" TYPE "TipoAlerta" USING ("tipo"::text::"TipoAlerta");
    ALTER TABLE "ReglaAlerta" ALTER COLUMN "tipo" TYPE "TipoAlerta" USING ("tipo"::text::"TipoAlerta");
    DROP TYPE "TipoAlerta_old";
  END IF;
END $$;
