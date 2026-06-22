# Operación y mantenimiento — checklist

## Puesta en marcha (una vez)

- [ ] Provisionar PostgreSQL y crear la base de la app.
- [ ] Definir secretos en el entorno del host: `AUTH_SECRET`, `JOBS_SECRET`, `RATE_LIMIT_KEY_SECRET`
      (nunca versionados). `npm run check:env` en verde.
- [ ] Aplicar migraciones (`npm run migrate:deploy`) y `npm run db:seed` (idempotente).
- [ ] Crear el primer administrador (`npm run create:admin`) y, tras el primer login, rotar su clave.
- [ ] Configurar el cron de `POST /api/jobs/alertas` (cada ~15 min, secreto en encabezado).
- [ ] Si se usan archivos en producción: `STORAGE_PROVIDER=s3` + bucket privado.
- [ ] HTTPS/dominio y, si procede, `TRUST_PROXY_HEADERS=true` tras un proxy de confianza.
- [ ] CSP: arrancar en `CSP_REPORT_ONLY=true`, verificar en navegador y luego forzar.

## Rutina periódica

- [ ] **Backups** automáticos de PostgreSQL y **prueba de restauración** periódica.
- [ ] Revisar logs (errores no controlados, fallos de rate limit, jobs) y `JobExecution`.
- [ ] `npm audit` periódico; aplicar parches **compatibles** (sin `--force`); registrar lo no corregible.
- [ ] Vigilar el tamaño de la tabla `RateLimit` (se purga sola, pero conviene monitorear).
- [ ] Revisar `AuditLog` para operaciones críticas y exportaciones.

## Antes de cada release

- [ ] `npm run lint && npm run typecheck && npm run test && npm run test:integration && npm run build`.
- [ ] `npm run check:env` con la configuración de destino.
- [ ] **Backup** previo a migraciones; `prisma migrate status`; `migrate:deploy`; `GET /api/health` 200.
- [ ] Plan de rollback listo (volver a la versión anterior; restaurar backup si es imprescindible).

## Contactos y referencias

- Seguridad: [SECURITY.md](SECURITY.md) · Despliegue/cron/backup: [DEPLOYMENT.md](DEPLOYMENT.md)
- Reportes: [REPORTS.md](REPORTS.md) · Estado y pendientes: [PROGRESS.md](PROGRESS.md)
