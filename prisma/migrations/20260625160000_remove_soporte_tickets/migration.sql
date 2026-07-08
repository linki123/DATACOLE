-- Retiro del soporte operativo (Consultas, Incidencias, Bloqueos, Tickets/SLA).
-- Borra sus datos y estructuras SIN tocar colegios, diagnósticos, inducciones,
-- reuniones, acuerdos ni usuarios. Idempotente. NO usar `migrate reset`.

-- 1) Borrar datos de ALERTAS de los tipos retirados (destinatarios → alertas → reglas).
DELETE FROM "AlertaDestinatario" WHERE "alertaId" IN (
  SELECT id FROM "Alerta" WHERE "tipo"::text IN (
    'TICKET_PRIMERA_RESPUESTA_PROXIMA','TICKET_PRIMERA_RESPUESTA_VENCIDA','TICKET_RESOLUCION_PROXIMA','TICKET_RESOLUCION_VENCIDA','TICKET_SIN_RESPONSABLE',
    'BLOQUEO_REPORTADO','CONSULTA_REQUIERE_INFO','INCIDENCIA_DERIVADA','BLOQUEO_CRITICO','BLOQUEO_PROXIMO_VENCER','BLOQUEO_VENCIDO','BLOQUEO_SIN_REPORTAR','PROXIMA_ACCION_VENCIDA'
  )
);
DELETE FROM "Alerta" WHERE "tipo"::text IN (
  'TICKET_PRIMERA_RESPUESTA_PROXIMA','TICKET_PRIMERA_RESPUESTA_VENCIDA','TICKET_RESOLUCION_PROXIMA','TICKET_RESOLUCION_VENCIDA','TICKET_SIN_RESPONSABLE',
  'BLOQUEO_REPORTADO','CONSULTA_REQUIERE_INFO','INCIDENCIA_DERIVADA','BLOQUEO_CRITICO','BLOQUEO_PROXIMO_VENCER','BLOQUEO_VENCIDO','BLOQUEO_SIN_REPORTAR','PROXIMA_ACCION_VENCIDA'
);
DELETE FROM "ReglaAlerta" WHERE "tipo"::text IN (
  'TICKET_PRIMERA_RESPUESTA_PROXIMA','TICKET_PRIMERA_RESPUESTA_VENCIDA','TICKET_RESOLUCION_PROXIMA','TICKET_RESOLUCION_VENCIDA','TICKET_SIN_RESPONSABLE',
  'BLOQUEO_REPORTADO','CONSULTA_REQUIERE_INFO','INCIDENCIA_DERIVADA','BLOQUEO_CRITICO','BLOQUEO_PROXIMO_VENCER','BLOQUEO_VENCIDO','BLOQUEO_SIN_REPORTAR','PROXIMA_ACCION_VENCIDA'
);

-- 2) Reducir el enum TipoAlerta (quitar los valores retirados). Recreación segura.
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'TipoAlerta' AND e.enumlabel = 'TICKET_RESOLUCION_VENCIDA'
  ) THEN
    ALTER TYPE "TipoAlerta" RENAME TO "TipoAlerta_old";
    CREATE TYPE "TipoAlerta" AS ENUM (
      'REUNION_PROXIMA','SEGUIMIENTO_VENCIDO','ACUERDO_PROXIMO','ACUERDO_VENCIDO','TAREA_PROXIMA','TAREA_VENCIDA','PLAN_ATRASADO','USO_BAJO','USO_REDUCCION'
    );
    ALTER TABLE "Alerta" ALTER COLUMN "tipo" TYPE "TipoAlerta" USING ("tipo"::text::"TipoAlerta");
    ALTER TABLE "ReglaAlerta" ALTER COLUMN "tipo" TYPE "TipoAlerta" USING ("tipo"::text::"TipoAlerta");
    DROP TYPE "TipoAlerta_old";
  END IF;
END $$;

-- 3) Quitar el acoplamiento de Acuerdo con tickets (columna inerte).
ALTER TABLE "Acuerdo" DROP COLUMN IF EXISTS "requiereTicket";

-- 4) Eliminar las tablas del subsistema (CASCADE retira solo sus propias FKs).
DROP TABLE IF EXISTS "TicketAdjunto" CASCADE;
DROP TABLE IF EXISTS "TicketEvento" CASCADE;
DROP TABLE IF EXISTS "Ticket" CASCADE;
DROP TABLE IF EXISTS "SlaPolicy" CASCADE;
DROP TABLE IF EXISTS "CategoriaTicket" CASCADE;
DROP TABLE IF EXISTS "Bloqueo" CASCADE;
DROP TABLE IF EXISTS "Incidencia" CASCADE;
DROP TABLE IF EXISTS "Consulta" CASCADE;

-- 5) Eliminar los enums propios del subsistema.
DROP TYPE IF EXISTS "EstadoTicket";
DROP TYPE IF EXISTS "TipoEventoTicket";
DROP TYPE IF EXISTS "EstadoConsulta";
DROP TYPE IF EXISTS "EstadoIncidencia";
DROP TYPE IF EXISTS "EstadoBloqueo";
