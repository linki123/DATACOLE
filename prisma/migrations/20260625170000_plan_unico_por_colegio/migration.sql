-- Una sola Ruta de Inducciones (PlanRecuperacion) por colegio.
-- Limpieza de planes LEGACY duplicados (de la generación manual antigua): por colegio
-- se conserva el plan VIGENTE (o, si no hay, el más reciente) y se eliminan los demás
-- aunque tengan datos. El cascade retira sus inducciones/tareas/reportes/vínculos de
-- reunión; las reuniones, colegios y diagnósticos NO se tocan. Idempotente. Sin reset.
-- El índice único parcial `PlanRecuperacion_colegio_vigente_unico` ya garantiza un solo
-- plan VIGENTE por colegio; esto resuelve los NO vigentes sobrantes.

DO $$
DECLARE
  borrados INT;
BEGIN
  WITH ranked AS (
    SELECT id, ROW_NUMBER() OVER (
      PARTITION BY "colegioId"
      ORDER BY "vigente" DESC, "createdAt" DESC, id DESC
    ) AS rn
    FROM "PlanRecuperacion"
  ), del AS (
    DELETE FROM "PlanRecuperacion"
    WHERE id IN (SELECT id FROM ranked WHERE rn > 1)
    RETURNING id
  )
  SELECT COUNT(*) INTO borrados FROM del;
  RAISE NOTICE 'plan_unico_por_colegio: % plan(es) legacy duplicado(s) eliminado(s) (cascade de inducciones/tareas/reportes/vínculos).', borrados;
END $$;
