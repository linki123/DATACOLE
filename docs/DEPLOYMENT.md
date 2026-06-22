# Despliegue y operación (runbook)

> Este repositorio deja **preparación técnica**. No se ha efectuado ningún despliegue real ni se han
> creado recursos de pago. Las acciones que requieren credenciales se marcan como **[MANUAL]**.

Separación de responsabilidades:

1. **Preparación técnica** (en el repo): Dockerfile, scripts, health check, migraciones, runbook.
2. **Despliegue real** [MANUAL]: provisionar host/BD/almacenamiento, inyectar secretos, ejecutar.
3. **Acciones con credenciales** [MANUAL]: S3, cron del proveedor, backups, dominio/HTTPS.

## Requisitos de runtime

Node.js 20.9+, PostgreSQL 16/17, almacenamiento de objetos S3-compatible (si `STORAGE_PROVIDER=s3`).
Build con Turbopack (Next 16). Salida `output: "standalone"`.

## Proveedor de despliegue

No hay proveedor fijado en los documentos. Base recomendada: **Docker** (portable, neutral).

- **Docker** (incluido): `Dockerfile` multi-stage + `.dockerignore`. Genera `.next/standalone`,
  arranca con `node server.js` como usuario no root, con `HEALTHCHECK` a `/api/health`.
- **Notas por proveedor**:
  - *Vercel*: el almacenamiento local NO persiste → exige `STORAGE_PROVIDER=s3`. El cron se configura
    con Vercel Cron apuntando a `POST /api/jobs/alertas`.
  - *Railway / Fly / Render / VM*: ejecutar el contenedor; PostgreSQL gestionado; cron del proveedor o
    del sistema (`cron`/Programador de tareas) para el endpoint de jobs.

`docker-compose.yml` se incluye **solo para desarrollo/demostración local** (app + PostgreSQL + un
servicio `migrate` de un solo uso). No es la arquitectura definitiva de producción.

## Build y arranque

```bash
npm ci
npm run build            # prisma generate + next build (standalone)
node .next/standalone/server.js   # o `npm run start`
```

En Docker, el build usa placeholders de `DATABASE_URL`/`AUTH_SECRET` (Prisma genera el cliente sin
conectar; las páginas son dinámicas y no se prerenderizan). Los valores REALES se inyectan en runtime.

## Migraciones de producción

**No** se ejecutan migraciones desde el `CMD` de cada réplica (varias instancias migrarían a la vez).
Las migraciones son un **paso de release separado**. Runbook:

1. **Backup** [MANUAL]: `pg_dump` de la base de producción (ver más abajo).
2. **Validar**: `npm run check:env` y revisar las migraciones pendientes (`prisma migrate status`).
3. **Aplicar**: `npm run migrate:deploy` (= `prisma migrate deploy`) desde un job/contenedor con el
   esquema (`prisma/`) y `DATABASE_URL` de producción. Las migraciones son **aditivas** (sin reset,
   sin DROP, sin borrado de datos).
4. **Comprobación de salud**: `GET /api/health` → 200.
5. **Rollback operativo**: si una migración aditiva causa problemas, revertir el despliegue de la app a
   la versión anterior (compatible con el esquema anterior por ser aditivo) y, si es imprescindible,
   restaurar desde el backup del paso 1. No editar migraciones ya aplicadas.

El `seed` **no** se ejecuta automáticamente en cada despliegue; es idempotente y se corre manualmente
cuando se necesite (`npm run db:seed`).

## Cron de jobs (alertas)

Invocar **`POST /api/jobs/alertas`** con el secreto en el encabezado (nunca en la URL):

```bash
curl -fsS -X POST https://TU-DOMINIO/api/jobs/alertas \
  -H "x-jobs-secret: $JOBS_SECRET"
```

- **Frecuencia recomendada**: cada 15 minutos.
- **Timeout**: 30–60 s por invocación.
- **Reintentos**: 1–2 con backoff; es idempotente (dedupeKey) y seguro reintentar.
- **No solapamiento**: el job usa un **lease recuperable** (`JobLock`); si hay otra ejecución en curso
  responde **409** (no se solapa) y el lease expira solo (`JOBS_LOCK_SECONDS`) si un proceso se cuelga.
- **Salud**: 200 = ejecutado; 409 = ya en curso; 401 = secreto inválido; 404 = endpoint deshabilitado
  (sin `JOBS_SECRET`). Rate limit adicional con `Retry-After`.
- **Seguridad**: el secreto va en el encabezado, nunca en parámetros de URL ni en logs.

Ejemplos: *Vercel Cron* (`vercel.json` con `crons`), *cron* de Linux (`*/15 * * * * curl …`),
*GitHub Actions* (`schedule`), o el Programador de tareas de Windows.

## Almacenamiento S3 (producción) [MANUAL]

1. Crear un bucket **privado** (sin acceso público).
2. Configurar `STORAGE_PROVIDER=s3`, `S3_BUCKET`, `S3_REGION` y credenciales (`S3_ACCESS_KEY_ID`/
   `S3_SECRET_ACCESS_KEY`) o un rol de instancia. Opcional: `S3_ENDPOINT`/`S3_FORCE_PATH_STYLE`
   (S3-compatibles) y `S3_PREFIX` por entorno.
3. La descarga sigue siendo por ruta protegida (la app autoriza y transmite vía `GetObject`); no se
   exponen el bucket ni las claves. Validación de MIME/extensión/tamaño antes de guardar.

> No se conecta a AWS ni se crean buckets/subidas sin credenciales y aprobación explícita.

## Backup y restauración [MANUAL]

```bash
# Backup
pg_dump --no-owner --format=custom "$DATABASE_URL" -f backup_$(date +%F).dump
# Restauración (a una base vacía)
pg_restore --no-owner --dbname "$DATABASE_URL" backup_YYYY-MM-DD.dump
```

Probar la restauración periódicamente en un entorno aparte. **Backups no probados ≠ backups.**

## Monitoreo

- Health check: `GET /api/health` (200/503; sin secretos).
- Logs estructurados (JSON) con redacción de secretos; vigilar errores de rate limit y de jobs.
- Revisar `JobExecution` para el historial del cron.

## Solución de problemas

| Síntoma | Causa probable | Acción |
|---|---|---|
| Arranque falla con "DATABASE_URL no está definida" | Falta la variable en runtime | Inyectar `DATABASE_URL`; `npm run check:env`. |
| Login responde "Demasiados intentos" | Rate limit | Esperar `Retry-After`; revisar abuso. |
| Gráficos/estilos rotos tras activar CSP | CSP estricta | Volver a `CSP_REPORT_ONLY=true`, revisar la consola del navegador. |
| `/api/jobs/alertas` responde 404 | Falta `JOBS_SECRET` | Configurar el secreto (deshabilitado de forma segura sin él). |
| Subidas/descargas fallan en producción | `STORAGE_PROVIDER=local` en multi-instancia | Usar `s3`. |
| 409 del cron | Otra ejecución en curso | Normal; reintentar luego. El lease expira solo. |

## E2E (Playwright) [MANUAL]

Requiere entorno dedicado: `E2E_DATABASE_URL` apuntando a `sistema_colegios_e2e` (guard obligatorio;
nunca toca `sistema_colegios`, `_test` ni `_shadow`), la app corriendo y el navegador instalado
(`npx playwright install chromium`). Ejecutar con `npm run test:e2e`. No forma parte de la validación
obligatoria; **no ejecutado** en este repositorio (sin navegador/entorno disponible).
