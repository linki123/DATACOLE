-- El plan ya no se restringe por diagnóstico (puede no tener uno y muchos comparten NULL).
-- La unicidad correcta es un solo plan vigente por colegio (índice que se conserva).
DROP INDEX IF EXISTS "PlanRecuperacion_diagnostico_vigente_unico";
