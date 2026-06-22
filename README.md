# Sistema Integral de Gestión y Recuperación de Colegios

Plataforma interna corporativa: gestión de colegios, asesores y asignaciones, diagnóstico
paramétrico, planes de recuperación, CRM (contactos/reuniones/acuerdos), mesa de acuerdos (tickets +
SLA), alertas internas, dashboard BI y perfil 360, reportes PDF/Excel y panel de configuración.

> Aplicación interna y autenticada. No es un sitio público.

## Stack

Node.js 20.9+ · Next.js 16 (App Router) · React 19 · TypeScript · PostgreSQL · Prisma 7 ·
Auth.js (v5) · Zod · Tailwind CSS · Recharts · TanStack Table · bcrypt · pdfkit · exceljs ·
AWS SDK v3 (S3, opcional).

## Documentación

- Requisitos: [docs/PROJECT_REQUIREMENTS.md](docs/PROJECT_REQUIREMENTS.md)
- Arquitectura: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Plan de fases: [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)
- Estado real: [docs/PROGRESS.md](docs/PROGRESS.md)
- Seguridad y endurecimiento: [docs/SECURITY.md](docs/SECURITY.md)
- Despliegue y operación (runbook): [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
- Reportes: [docs/REPORTS.md](docs/REPORTS.md)
- Operación y mantenimiento (checklist): [docs/OPERATIONS.md](docs/OPERATIONS.md)

## Instalación local

Requisitos: Node.js 20.9+, PostgreSQL 16/17 accesible.

```bash
# 1) Dependencias
npm ci

# 2) Variables de entorno: copia la plantilla y completa los valores localmente
cp .env.example .env        # en Windows PowerShell: Copy-Item .env.example .env

# 3) Genera el cliente Prisma y aplica las migraciones a la base de desarrollo
npm run db:generate
npm run migrate:deploy

# 4) Datos iniciales (permisos, roles, catálogos, configuración) — idempotente
npm run db:seed

# 5) Crea el primer administrador (transitorio; usa variables ADMIN_* del .env)
npm run create:admin

# 6) Arranca en desarrollo
npm run dev
```

Abre http://localhost:3000.

### Variables de entorno

La plantilla completa está en [`.env.example`](.env.example). Resumen de las obligatorias por entorno:

| Variable | Cuándo | Descripción |
|---|---|---|
| `DATABASE_URL` | siempre | Conexión PostgreSQL de la app. |
| `AUTH_SECRET` | producción | Secreto de Auth.js (`npx auth secret`). |
| `AUTH_URL` | según host | URL base de la app. |
| `JOBS_SECRET` | producción / cron | Secreto del endpoint de jobs (encabezado `x-jobs-secret`). |
| `RATE_LIMIT_KEY_SECRET` | producción | HMAC para anonimizar claves de rate limit. |
| `STORAGE_PROVIDER` | siempre | `local` (dev) o `s3` (prod). |
| `S3_*` | si `STORAGE_PROVIDER=s3` | Bucket privado, región, credenciales/prefijo. |
| `REPORTES_MAX_FILAS` | opcional | Tope de filas por exportación (def. 5000). |
| `TRUST_PROXY_HEADERS` | tras proxy | Habilita leer `x-forwarded-for`. |
| `CSP_REPORT_ONLY` | rollout CSP | `true` para CSP en modo observación. |

`npm run check:env` valida que estén presentes las variables pertinentes a la configuración actual
(reporta nombres faltantes, nunca valores).

## Scripts

| Script | Acción |
|---|---|
| `npm run dev` | Servidor de desarrollo. |
| `npm run build` / `npm run start` | Build de producción / arranque. |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript. |
| `npm run test` / `npm run test:integration` | Unitarias / integración (PostgreSQL real). |
| `npm run test:e2e` | E2E Playwright (requiere entorno dedicado; ver docs/DEPLOYMENT.md). |
| `npm run check:env` | Verificación de variables de entorno. |
| `npm run db:generate` / `npm run migrate:deploy` / `npm run db:seed` | Prisma. |
| `npm run create:admin` | Crea/promueve el primer administrador. |

## Permisos y roles

RBAC persistido en PostgreSQL y verificado **en servidor** (ocultar botones no autoriza). Roles
sembrados: `JEFE_SISTEMAS`, `JEFE_SOPORTE`, `JEFE_ADMIN` (super administradores, todos los permisos),
`COMERCIAL` (CRM + dashboard global + reportes) y `ASESOR` (sus colegios; diagnóstico, recuperación,
tickets, dashboard/reportes acotados a su alcance). Los permisos son códigos estables
(`colegios.ver`, `tickets.gestionar`, `dashboard.global`, `reportes.exportar`, `configuracion.gestionar`, …).

## Funcionalidades (guía rápida de usuario)

- **Colegios**: alta/edición, estado operativo, contactos. Ficha 360 con resumen consolidado.
- **Asesores**: carga con semáforo configurable y asignación (máx. configurable por asesor; un colegio
  con una sola asignación activa).
- **Diagnóstico**: ejecución paramétrica; al finalizar congela snapshots inmutables y calcula el nivel.
- **Recuperación**: matriz consolidada de seguimiento (`/recuperacion`: inducciones por colegio, con
  estado y % por inducción, filtros y responsive) + planes, inducciones, tareas y evidencias.
- **CRM**: contactos (un principal por colegio), reuniones y acuerdos; un acuerdo puede generar ticket.
- **Tickets/SLA**: estados, primera respuesta y resolución con objetivos; cierre con evidencia.
  Soporte/asesor **toma** tickets disponibles (autoasignación); asignar a otros, cerrar, reabrir
  (con motivo) y cancelar son acciones de jefatura (`tickets.asignar` / `tickets.cerrar`); los
  resueltos/cerrados quedan en solo lectura.
- **Alertas**: notificaciones internas generadas por el cron y al leer; centro en `/alertas`.
- **Dashboard**: indicadores con alcance e isolación por asesor; perfil 360 por colegio.
- **Reportes**: exportación PDF/Excel (ver [docs/REPORTS.md](docs/REPORTS.md)).
- **Configuración** (`/configuracion/*`): diagnóstico, recuperación, CRM, tickets, alertas,
  **estados de colegio** y **semáforo de asesores**.

## Despliegue

Preparación provider-agnóstica con Docker (salida `standalone`). El runbook completo —migraciones de
producción, cron, S3, backup/restore, rollback, monitoreo y troubleshooting— está en
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). **No** hay despliegue real efectuado en este repositorio.

## Estado del proyecto

**Completado técnicamente y preparado para despliegue.** Distinto de *desplegado en producción*
(requiere infraestructura, credenciales y acciones manuales). Ver [docs/PROGRESS.md](docs/PROGRESS.md)
para el detalle y la matriz de pendientes.
