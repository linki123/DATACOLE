-- Elimina del catálogo los permisos retirados del soporte operativo
-- (Consultas, Incidencias, Bloqueos, Tickets). Quita primero sus asignaciones a
-- roles y luego el permiso. Idempotente; el seed no los recrea.

DELETE FROM "RolePermission" WHERE "permissionId" IN (
  SELECT id FROM "Permission"
  WHERE "code" LIKE 'tickets.%' OR "code" LIKE 'consultas.%' OR "code" LIKE 'incidencias.%' OR "code" LIKE 'bloqueos.%'
);
DELETE FROM "Permission"
WHERE "code" LIKE 'tickets.%' OR "code" LIKE 'consultas.%' OR "code" LIKE 'incidencias.%' OR "code" LIKE 'bloqueos.%';
