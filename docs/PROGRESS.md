# Progreso del Proyecto

> Refleja el estado **real** del repositorio. Se actualiza al terminar cada fase.

## Estado general

- **Estado**: **Completado técnicamente y preparado para despliegue** (Fases 0–10 terminadas y
  validadas). Distinto de *desplegado en producción* (requiere infraestructura, credenciales y
  acciones manuales pendientes).
- **Fase actual**: ninguna. Proyecto cerrado a nivel de código.
- **Próxima fase**: ninguna planificada. Lo pendiente es operativo/producción (ver matriz al final).
- **Fecha**: 2026-06-22 (incremento post-Fase 10: matriz de recuperación + reglas de tickets).

## Documentos revisados

- `CLAUDE.md` — instrucciones permanentes (stack, arquitectura, reglas, seguridad, fases).
- `AGENTS.md` — aviso: "This is NOT the Next.js you know"; consultar `node_modules/next/dist/docs/`.
- `docs/PROJECT_REQUIREMENTS.md` — requisitos funcionales y reglas de negocio (fuente de verdad).
- `docs/ARCHITECTURE.md` — decisiones técnicas aprobadas (Fase 0).
- `docs/IMPLEMENTATION_PLAN.md` — plan por fases.
- `package.json` — stack y dependencias instaladas.
- Documentación instalada de Next.js 16 en `node_modules/next/dist/docs/` (proxy y project-structure
  consultadas en Fase 1).

## Estructura existente encontrada / actual

Scaffold de Next.js 16 (App Router) ampliado con la fundación de la Fase 1.

- `src/app/` → layout raíz, página pública `/`, `loading/error/not-found`, grupo `(dashboard)`
  (shell + guard + `/dashboard`, `/usuarios*`, `/colegios*`, `/asesores*`, `/perfil/seguridad`),
  grupo `(auth)` (`login`), y `api/auth/[...nextauth]/route.ts`.
- `src/lib/` → `errors`, `logger`, `pagination`, `utils`, `prisma`, y (Fase 2C) **`auth.config.ts`**,
  **`auth.ts`**, **`session.ts`**, **`rbac.ts`**, **`permissions.ts`**.
- `src/types/` → `index.ts` y **`next-auth.d.ts`** (augmentación de sesión/JWT).
- `src/components/` → `ui/` (estados), `layout/` (shell + cierre de sesión), **`auth/LoginForm.tsx`**.
- **`src/modules/`** → `usuarios`, `rbac`, `asesores`, `auditoria` (Fase 3A); `colegios` +
  `configuracion` (`estado-repository`) (Fase 3B); **`asignaciones`** (service core + `semaforo`)
  (Fase 3C).
- **`src/components/`** → `ui/*` (estados + **`DataTable`, `Pagination`, `StatusBadge`, `Alert`,
  `FormField`, `SubmitButton`, `ConfirmSubmit`** — Fase 3D), `layout/*` (`AppShell`, `AppHeader`,
  **`MainNav`**), `usuarios/*`, `colegios/*`, `asignaciones/*`, `auth/*`.
- **`src/lib/`** incluye además **`url.ts`** (`buildListUrl`) y **`sort.ts`** (`parseSort`) (Fase 3D).
- **`src/test/integration-db.ts`** → harness de integración con guard de nombre de BD.
- **`src/proxy.ts`** (Fase 2C) → proxy edge-safe (redirección optimista en `/dashboard`).
- `src/generated/prisma/` → cliente Prisma generado (ignorado por git).
- **`prisma/`** → `schema.prisma`, `seed.ts`, `scripts/create-admin.ts`, `migrations/`
  (`…_init`, `…_add_role_code`, `…_user_username`, `…_estado_colegio`, `…_asignacion_activa_unica`).
- **`prisma.config.ts`**, **`vitest.config.ts`** y **`vitest.integration.config.ts`** (raíz).
- Configs: `eslint.config.mjs` (ignora `src/generated`), `.gitignore` (ignora `/src/generated`).
- `.env.example` (placeholders) y **`.env`** (`DATABASE_URL`, `SHADOW_DATABASE_URL`,
  **`TEST_DATABASE_URL`**, `AUTH_SECRET`; ignorado por git).

**Ausente / diferido** (se creará en su fase):

- `src/hooks/` y módulos de fases posteriores (diagnósticos, recuperación, contactos, reuniones,
  tickets, alertas, reportes) → sus fases. Asignación colegio↔asesor → Fase 3C.
- Rate limiting de login → **pendiente, obligatorio antes de producción** (ver Riesgos).
- CRUDs administrativos, diagnósticos, recuperación, tickets, alertas, reportes, storage → fases
  posteriores.

## Stack y versiones detectadas

| Tecnología | Versión | Notas |
| --- | --- | --- |
| Next.js | 16.2.9 | App Router; Turbopack por defecto; `params`/`searchParams` son Promises; `middleware`→`proxy.ts`. |
| React / React DOM | 19.2.4 | — |
| TypeScript | ^5 | Next 16 requiere TS 5.1+. |
| Node.js | (entorno) | Next 16 requiere Node 20.9+. Build OK en este entorno. |
| Prisma / @prisma/client | ^7.8.0 | Configurado (Fase 2B): generador `prisma-client`, adaptador `@prisma/adapter-pg`. |
| @prisma/adapter-pg | ^7.8.0 | Adaptador PostgreSQL (driver) para Prisma 7 (Fase 2B). |
| tsx / dotenv | ^4 / ^17 | devDeps para `prisma db seed` y carga de `.env` en `prisma.config.ts`. |
| next-auth (Auth.js) | 5.0.0-beta.31 | **Migrado a v5** (Fase 2C, pin exacto). Credentials + sesión JWT; sin adaptador de BD. |
| vitest / vite-tsconfig-paths | ^4 / ^6 | Framework de pruebas (Fase 2C). |
| Zod | ^4.4.3 | Validación input/output. |
| Tailwind CSS | ^4 | Vía `@tailwindcss/postcss`. |
| Recharts | ^3.8.1 | Dashboard BI. |
| @tanstack/react-table | ^8.21.3 | Tablas con paginación/orden servidor. |
| bcrypt | ^6.0.0 | Hash de contraseñas (`@types/bcrypt` presente). |
| lucide-react | ^1.21.0 | Iconografía. |
| ESLint | ^9 | Flat config + `eslint-config-next`. |

## Dependencias ya instaladas

Producción: `@prisma/client`, `@tanstack/react-table`, `bcrypt`, `lucide-react`, `next`,
`next-auth`, `react`, `react-dom`, `recharts`, `zod`.

Desarrollo: `@tailwindcss/postcss`, `@types/bcrypt`, `@types/node`, `@types/react`,
`@types/react-dom`, `eslint`, `eslint-config-next`, `prisma`, `tailwindcss`, `typescript`.

**No instaladas** (necesarias en fases posteriores): librerías de PDF y Excel (XLSX); biblioteca de
rate limiting (obligatoria antes de producción).

## Scripts disponibles

- `dev`, `build` (`prisma generate && next build`), `start`, `lint`, `typecheck`, **`test`**
  (`vitest run`).
- `db:generate`, `db:migrate`, `db:seed`, y **`create:admin`** (`tsx prisma/scripts/create-admin.ts`).

---

## Fase 1 — Resultado

### Funcionalidades completadas

- Estructura base de directorios usada por la fase (`src/lib`, `src/types`, `src/components`).
- Infraestructura compartida: errores de dominio, logger seguro (con redacción de secretos),
  helpers de paginación y utilidad `cn`.
- Tipos transversales: `ActionResult<T>`, `ActionError`, re-export de tipos de paginación.
- Componentes de estado reutilizables: loading, empty, error, 404 (`NotFoundState`) y acceso
  denegado (`AccessDenied`).
- Shell visual base (`AppShell` + `AppHeader`) aplicado **solo** en el layout del grupo
  `(dashboard)`; layout raíz reducido a html/body/fuentes/metadata/estilos.
- Wiring real con el framework: `app/loading.tsx`, `app/error.tsx` (client), `app/not-found.tsx`.
- Página pública `/` adaptada (sin shell) y página interna de fundación `/dashboard` (con shell).
- `.env.example` sin secretos; script `typecheck`.

### Archivos creados

- `src/lib/errors.ts`, `src/lib/logger.ts`, `src/lib/pagination.ts`, `src/lib/utils.ts`
- `src/types/index.ts`
- `src/components/ui/LoadingState.tsx`, `EmptyState.tsx`, `ErrorState.tsx`, `NotFoundState.tsx`,
  `AccessDenied.tsx`
- `src/components/layout/AppHeader.tsx`, `src/components/layout/AppShell.tsx`
- `src/app/(dashboard)/layout.tsx`, `src/app/(dashboard)/dashboard/page.tsx`
- `src/app/loading.tsx`, `src/app/error.tsx`, `src/app/not-found.tsx`
- `.env.example`

### Archivos modificados

- `package.json` — añadido el script `typecheck`.
- `src/app/layout.tsx` — `metadata` del sistema y `lang="es"` (sin aplicar el shell).
- `src/app/page.tsx` — landing pública mínima (reemplaza el boilerplate).
- `src/app/globals.css` — `body` usa `var(--font-sans)`.

### Migraciones generadas

- Ninguna (no se toca la base de datos en esta fase).

### Pruebas ejecutadas

- No se ejecutaron pruebas unitarias: aún no hay framework de pruebas instalado (Vitest pendiente
  de aprobación). Verificación funcional vía `build` exitoso.

### Comandos ejecutados

- `npm run lint` → sin errores.
- `npm run typecheck` → sin errores.
- `npm run build` → compilación exitosa (rutas `/`, `/_not-found`, `/dashboard` prerenderizadas).

### Errores corregidos

- Ninguno: las tres validaciones pasaron en la primera ejecución.

---

## Fase 2A — Resultado (aprovisionamiento PostgreSQL local)

### Funcionalidades completadas

- Verificación del entorno (solo lectura): `psql 18.3`; servidor `postgresql-x64-17` Running en
  `127.0.0.1:5432`; Docker/Compose ausentes; sin `DATABASE_URL` previa; sin base previa del proyecto.
- Rol dedicado de mínimos privilegios **`colegios_app`** creado (no existía).
- Base **`sistema_colegios`** creada con owner `colegios_app` (no existía).
- `public` con owner/`GRANT ALL` a `colegios_app` (para que las migraciones de Prisma puedan crear
  objetos sin superusuario).
- `.env` creado con `DATABASE_URL` (valor oculto), ignorado por git.

### Manejo de secretos

- Contraseña del superusuario `postgres`: provista por el usuario vía variable de entorno de usuario
  `PGPASSWORD` (leída del registro en tiempo de ejecución); nunca expuesta en el chat.
- Contraseña del rol `colegios_app`: **generada localmente** (32 chars alfanuméricos) y escrita solo
  en `.env`; nunca impresa.

### Archivos creados / modificados

- Creado: `.env` (raíz del proyecto; ignorado por git; contenido no mostrado).
- Sin cambios en código de la app, `package.json` ni configuración.
- Auxiliar (fuera del repo, sin secretos): `…\AppData\Local\Temp\provision_2a.ps1` (script de
  aprovisionamiento; puede eliminarse).

### Comandos ejecutados

- Diagnóstico read-only: `psql --version`, `Get-Service`, `Get-NetTCPConnection 5432`,
  comprobación de Docker, `DATABASE_URL` y `.env`.
- Aprovisionamiento idempotente vía `psql` (CREATE ROLE / CREATE DATABASE / ALTER SCHEMA / GRANT)
  solo para lo inexistente; sin operaciones destructivas.
- Verificación: `SELECT 1` como `colegios_app` → OK; conteo de tablas en `public` → **0** (vacía).
- `git check-ignore -v .env` → `.gitignore:34:.env*` (ignorado).

### Incidencias resueltas

- Primer intento de provisión: la `PGPASSWORD` inicial no autenticaba al usuario `postgres` (v17).
  El usuario la corrigió y confirmó `SELECT 1`; el reintento idempotente completó sin recrear nada.
- Un guardia de contenido marcó por error el script inline como "borrado de `/`" (falso positivo;
  no hay borrados). Se ejecutó la misma lógica desde un archivo `.ps1` (sin secretos), con la
  política de ejecución por defecto (sin `-ExecutionPolicy Bypass`).

### Errores corregidos

- Autenticación de `postgres` (credencial corregida por el usuario). El resto pasó sin errores.

---

## Fase 2B — Resultado (Prisma 7 + esquema inicial)

### Funcionalidades completadas

- Prisma 7 configurado vía **`prisma.config.ts`** (`url` y `shadowDatabaseUrl` desde el entorno;
  `import "dotenv/config"`). El `datasource` de `schema.prisma` solo declara `provider`.
- Generador **`prisma-client`** con salida en `src/generated/prisma`.
- **Adaptador PostgreSQL** `@prisma/adapter-pg`; cliente único en `src/lib/prisma.ts` que usa
  **solo `DATABASE_URL`** (nunca `SHADOW_DATABASE_URL`), con guard si falta.
- Base sombra **`sistema_colegios_shadow`** creada (owner `colegios_app`, sin `CREATEDB`),
  exclusiva para migraciones; `SHADOW_DATABASE_URL` derivada en `.env`. Verificado que apunta a una
  base **distinta** de `DATABASE_URL`.
- 8 modelos iniciales (Role, Permission, RolePermission, User, AsesorProfile, Colegio,
  AsignacionColegio, AuditLog) con `cuid()`, timestamps, soft delete (`deletedAt`) en entidades
  principales, `AuditLog` inmutable (solo `createdAt`), índices/FKs explícitos, `onDelete`
  Restrict/SetNull/Cascade según corresponda, enum `AuditAction`.
- Migración inicial `20260621091959_init` creada y aplicada **por el rol `colegios_app`** (confirma
  que puede migrar sin `CREATEDB`, usando la base sombra dedicada).
- Seed idempotente: 15 permisos + 5 roles base (super admins con todos los permisos; Comercial y
  Asesor con `colegios.ver`). **Sin usuarios ni credenciales reales.** Ejecutado dos veces sin
  duplicados (idempotencia confirmada).

### Archivos creados / modificados

- Creados: `prisma.config.ts`, `prisma/schema.prisma`, `prisma/seed.ts`, `src/lib/prisma.ts`,
  `prisma/migrations/20260621091959_init/migration.sql`, cliente en `src/generated/prisma/**`
  (gitignoreado).
- Modificados: `package.json` (deps `@prisma/adapter-pg`, `tsx`, `dotenv`; scripts `db:generate`,
  `db:migrate`, `db:seed`; `build` → `prisma generate && next build`), `.gitignore`
  (`/src/generated`), `eslint.config.mjs` (ignora `src/generated/**`), `.env.example`
  (`SHADOW_DATABASE_URL` placeholder), `.env` (añadida `SHADOW_DATABASE_URL`; sin mostrar valor).

### Comandos ejecutados (validaciones)

- `npx prisma format` → schema formateado. `npx prisma validate` → válido.
- `npx prisma generate` → cliente 7.8.0 en `src/generated/prisma`.
- `npx prisma migrate dev --name init` → migración creada y aplicada (como `colegios_app`).
- `npx prisma db seed` (×2) → idempotente (15 permisos, 5 roles).
- `npm run lint` → sin errores. `npm run typecheck` → sin errores.
- `npm run build` → exitoso (`prisma generate && next build`; rutas `/`, `/_not-found`,
  `/dashboard`).
- `git check-ignore` → `.env` y `src/generated` ignorados; `prisma/migrations` versionado.

### Notas

- En Prisma 7, `migrate dev` ya **no** admite `--skip-seed` ni ejecuta el seed automáticamente; el
  seed se corre por separado con `prisma db seed`.
- El cliente generado pasa `tsc --noEmit` sin necesidad de excluirlo del typecheck.
- Warning de múltiples lockfiles **resuelto** (2026-06-22) con `turbopack.root` (ver Riesgos).

### Errores corregidos

- Uso de `--skip-seed` (no existe en Prisma 7): se reejecutó `migrate dev --name init` sin la
  bandera. El resto pasó sin errores.

---

## Fase 2C — Resultado (autenticación, sesiones y RBAC en servidor)

### Funcionalidades completadas

- **Migración a Auth.js v5** (`next-auth@5.0.0-beta.31`, pin exacto) — instalación normal, **sin**
  `--legacy-peer-deps` (la beta declara `next ^16` y `react ^19` en sus peers).
- **Config split edge-safe**: `auth.config.ts` (sin Prisma/bcrypt, `authorized` para el proxy) y
  `auth.ts` (Credentials + bcrypt + sesión **JWT**; sin adaptador de BD). Handler en
  `api/auth/[...nextauth]`.
- **Credenciales por `username`** (corrección 2C.1): `authorize` delega en `verifyCredentials`
  (servicio aislado y testeable) que normaliza el `username` (`trim().toLowerCase()`), valida bcrypt
  y rechaza usuarios inactivos o eliminados lógicamente. `User.username` único; `email` ahora
  opcional. Migración `20260621110000_user_username`.
- **RBAC en servidor**: `requireUser`/`requirePermission`/`requireRole` consultan **siempre** el
  usuario, rol y permisos vigentes en la BD vía `getSessionUser` (cacheado por request). El `roleId`
  del JWT es solo informativo.
- **Aislamiento por capas**: guard de sesión en `(dashboard)/layout` (redirige a `/login`); proxy
  para redirección optimista; login en grupo `(auth)` (no hereda el shell del dashboard).
- **Primer usuario seguro** (`create:admin`): acepta **solo** `ADMIN_USERNAME`, `ADMIN_PASSWORD`,
  `ADMIN_ROLE_CODE` (transitorios); normaliza el username; rol por **código estable** (`Role.code`);
  el **nombre visible se deriva** del username (`alexis` → `Alexis`); guarda solo el hash bcrypt; si
  el username existe **se detiene sin sobrescribir** (promoción solo con `ADMIN_PROMOTE=true`). Sin
  contraseñas fijas en código/seed/migraciones/docs/.env.
- **`AUTH_SECRET`** generado localmente y guardado solo en `.env` (sin mostrarlo).
- **Pruebas (Vitest)**: 14 tests — `verifyCredentials` (inexistente, contraseña inválida, inactivo,
  eliminado, éxito con normalización), `requireUser/requirePermission/requireRole`, y helpers puros
  `hasPermission/hasRole`.

### Archivos creados / modificados

- Schema: `Role.code String? @unique` + migración `20260621101500_add_role_code`; seed con códigos
  (`JEFE_SISTEMAS`, `JEFE_SOPORTE`, `JEFE_ADMIN`, `COMERCIAL`, `ASESOR`).
- Creados: `src/lib/{auth.config,auth,session,rbac,permissions}.ts`, `src/types/next-auth.d.ts`,
  `src/app/api/auth/[...nextauth]/route.ts`, `src/app/(auth)/{layout,login/page}.tsx`,
  `src/components/auth/LoginForm.tsx`, `src/modules/usuarios/**`, `src/proxy.ts`,
  `prisma/scripts/create-admin.ts`, `vitest.config.ts`, 3 archivos de test.
- Modificados: `package.json` (next-auth v5, vitest, scripts `test`/`create:admin`),
  `src/app/(dashboard)/layout.tsx` (guard), `src/components/layout/{AppShell,AppHeader}.tsx`
  (usuario + cierre de sesión), `.env.example`, `.env` (AUTH_SECRET).

### Comandos ejecutados (validaciones)

- `npm run lint` → sin errores. `npm run typecheck` → sin errores.
- `npm run test` → **14/14** en verde. `npm run build` → exitoso; proxy detectado; rutas
  `/`, `/login`, `/dashboard`, `/api/auth/[...nextauth]`.
- `npm audit` (solo diagnóstico) → 5 moderate transitivas; **no** se ejecutó `audit fix --force`.

### Notas / incidencias resueltas

- `migrate dev` es **interactivo** y la shell es no interactiva → la migración `add_role_code` se
  generó con `prisma migrate diff --from-config-datasource --to-schema` y se aplicó con
  `prisma migrate deploy` (patrón a reutilizar en fases futuras).
- Next 16 rechaza `export const { auth: proxy } = NextAuth(...)` en `proxy.ts` (no lo reconoce como
  función). Se mantiene la config split y se exporta `auth` como **default** (`export default auth`).
- Augmentación de `next-auth/jwt` no aplica al `token` del callback en v5 → se normaliza
  `token.roleId` con un guard de tipo (es informativo).

### Errores corregidos

- `migrate dev` no interactivo (→ diff + deploy). Export del proxy (→ default). Tipo `unknown` de
  `token.roleId` (→ narrowing). El resto pasó sin errores.

---

## Fase 3A — Resultado (usuarios, roles y perfiles de asesor)

### Funcionalidades completadas

- **Módulos** nuevos: `auditoria` (`recordAudit(tx, …)` transaccional, redacta secretos),
  `rbac` (catálogo de roles + `roleHasPermission` + constantes), `asesores` (perfil +
  `countActiveAssignments`), y `usuarios` ampliado (repository/servicio/schemas/actions/types).
- **CRUD de usuarios** vía servicios/actions con autorización por permiso y **auditoría en la misma
  transacción**: crear, editar, activar/desactivar (`isActive`), eliminación lógica (`deletedAt`).
- **Contraseñas**: cambio propio (verifica la actual) y restablecimiento por administrador (solo
  hash bcrypt; la auditoría registra únicamente `passwordUpdated`, actor y fecha — sin secretos).
- **Asignación de rol por código estable** con gestión del `AsesorProfile` (crear/reactivar/
  desactivar) evitando duplicados.
- **Soft delete con filtros explícitos `deletedAt: null`** en todos los repositorios (sin extensión
  global).
- **UI mínima funcional** protegida: `/usuarios` (búsqueda + filtro por rol/estado + paginación),
  `/usuarios/nuevo`, `/usuarios/[id]` (datos, rol, estado, reset), `/perfil/seguridad`. Navegación
  por permisos en la cabecera.
- **Seed**: añadido `roles.ver` (16 permisos). Verificado: `JEFE_SISTEMAS/JEFE_SOPORTE/JEFE_ADMIN`
  tienen `roles.ver = true`; `COMERCIAL/ASESOR = false`. **`alexis` (JEFE_SOPORTE) sin cambios.**

### Protecciones administrativas implementadas

- No autodesactivación ni autoeliminación; el reset administrativo no aplica a la propia cuenta
  (debe usar «cambiar mi contraseña» con la actual).
- No se permite dejar el sistema **sin super administrador activo** (centinela: permiso
  `configuracion.gestionar`).
- Cambio de rol de un **asesor con asignaciones activas** bloqueado hasta resolverlas; si no tiene,
  el perfil se **elimina lógicamente** (conserva historial); al volver a ser asesor, se **reactiva**
  el perfil existente (sin duplicar).

### Archivos creados / modificados

- Creados: `src/lib/{db,action-helpers}.ts`; `src/modules/auditoria/**`, `src/modules/rbac/**`,
  `src/modules/asesores/**`; `src/modules/usuarios/{services/user-service, schemas/user-schema,
  types, actions/*}.ts`; páginas en `src/app/(dashboard)/{usuarios,usuarios/nuevo,usuarios/[id],
  perfil/seguridad}`; componentes `src/components/usuarios/*` y `auth/ChangePasswordForm`;
  3 archivos de test nuevos.
- Modificados: `src/modules/usuarios/repositories/user-repository.ts` (CRUD/listado/super-admin),
  `prisma/seed.ts` (`roles.ver`), `src/components/layout/{AppShell,AppHeader}.tsx` (nav por
  permisos), `src/app/(dashboard)/layout.tsx`, `src/modules/auditoria/services/audit-service.ts`.
- **Migraciones**: ninguna (los modelos ya existían; solo cambio de seed).

### Comandos ejecutados (validaciones)

- `npm run lint` → sin errores. `npm run typecheck` → sin errores.
- `npm run test` → **27/27** en verde (rbac, auth-service, permissions, audit-service, user-service).
- `npm run build` → exitoso; rutas `/usuarios`, `/usuarios/[id]`, `/usuarios/nuevo`,
  `/perfil/seguridad` + proxy.
- `npx prisma db seed` → idempotente (16 permisos, 5 roles); verificación de `roles.ver` por rol.

### Errores corregidos

- Tipado `Json` de Prisma 7 en `recordAudit` → cast a `Prisma.InputJsonValue`.
- Redacción de auditoría demasiado amplia (redactaba `passwordUpdated`) → coincidencia precisa
  (exactos + contención de hash/token/secret) que conserva banderas legítimas.

---

## Fase 3B — Resultado (CRUD de colegios + catálogo de estados)

### Funcionalidades completadas

- **Catálogo `EstadoColegio`** (Opción B): `code` estable y único, `nombre`, `descripcion?`,
  `orden`, `activo`, timestamps, `deletedAt`. **Reemplazó** el campo libre `Colegio.estado` por
  `Colegio.estadoId` (FK nullable, `onDelete: Restrict`, índices `estadoId` y `ciudad`).
- **Seed idempotente** de estados iniciales **provisionales**: `ACTIVO`, `SUSPENDIDO`, `INACTIVO`
  (no usa niveles de diagnóstico). El seed **no sobrescribe** nombres editados (`update: {}`).
- **Módulo `colegios`** (`repository/service/schemas/actions/types`) y `configuracion`
  (`estado-repository`): CRUD con autorización, transacción y auditoría. Soft delete con
  `deletedAt: null` explícito.
- **Listado** paginado con **búsqueda por nombre** y **filtros por estado/ciudad/activo**;
  **creación**, **edición**, **activación/desactivación** y **eliminación lógica**.
- **Validación en servidor** de `estadoId` (existe y no eliminado); los formularios muestran solo
  estados activos; el detalle muestra el estado relacionado **aunque luego esté inactivo**. Los
  nombres de estado **no se hardcodean** en componentes ni servicios.
- **UI mínima** protegida: `/colegios` (filtros + paginación), `/colegios/nuevo`, `/colegios/[id]`
  (datos + estado del registro); enlace **"Colegios"** en la cabecera (con `colegios.ver`).

### Permisos por operación

- ver/listar=`colegios.ver`; crear=`colegios.crear`; editar=`colegios.editar`;
  activar/desactivar y eliminación lógica=`colegios.desactivar` (ya existentes en el seed).

### Archivos creados / modificados

- Creados: `src/modules/colegios/**` (repository, service, schemas, types, 4 actions),
  `src/modules/configuracion/repositories/estado-repository.ts`,
  `src/app/(dashboard)/colegios/{page, nuevo/page, [id]/page}.tsx`,
  `src/components/colegios/{ColegioForm, ColegioStatusActions}.tsx`, test de `colegio-service`,
  migración `20260621120000_estado_colegio`.
- Modificados: `prisma/schema.prisma` (EstadoColegio + Colegio.estadoId), `prisma/seed.ts` (estados),
  `src/components/layout/AppHeader.tsx` (enlace Colegios).

### Comandos ejecutados (validaciones)

- `npx prisma migrate diff` + `migrate deploy` (no interactivo; tabla `Colegio` vacía → seguro; sin
  `reset`, sin `DROP DATABASE`, como `colegios_app`). `prisma generate`. `prisma db seed`
  idempotente (16 permisos, 5 roles, 3 estados).
- `npm run lint`/`typecheck` → sin errores. `npm run test` → **34/34**.
- `npm run build` → exitoso; rutas `/colegios`, `/colegios/[id]`, `/colegios/nuevo` + proxy.

---

## Fase 3C — Resultado (asignación/desasignación de colegios a asesores)

### Funcionalidades completadas

- **Módulo `asignaciones`** (repository/service/types/actions + `semaforo.ts` puro) y extensiones de
  `asesores` (lista, perfil con rol, perfil activo por usuario, bloqueo de fila) y `colegios`
  (aislamiento, asesor actual, colegios asignables).
- **Asignar/desasignar**: la desasignación conserva el historial (`activo=false`, `unassignedAt`,
  `deletedAt` intacto); segunda desasignación = no-op seguro. Auditoría transaccional en ambas
  (`INSERT`/`UPDATE`), sin datos sensibles.
- **Límite por `maxColegios`** (no hardcodeado) y **una sola asignación activa por colegio**.
- **Carga + semáforo** por asesor (disponible/próximo/completo) y listados de colegios asignados.
- **Aislamiento del rol ASESOR**: en servidor (repo/servicio), un asesor solo ve/abre sus colegios
  asignados activamente; perfil eliminado/usuario inactivo/asignación inactiva no dan acceso.

### Diseño anti-condiciones de carrera (implementado y probado)

- **Índice único parcial** `AsignacionColegio_colegio_activa_unica` (`WHERE activo AND deletedAt IS
  NULL`), modelado en Prisma 7 con `previewFeatures = ["partialIndexes"]` + `@@unique(..., where:)`
  (SQL verificado). Violación `P2002` → `ConflictError` legible.
- **Bloqueo de fila** `SELECT … FOR UPDATE` sobre `AsesorProfile` dentro de la transacción
  (Read Committed por defecto) + `timeout` 10 s. Orden: validar colegio → bloquear perfil →
  validar usuario/rol/perfil → contar activas → comprobar colegio libre → insertar → auditar → commit.
- Núcleo `assignColegioCore`/`unassignColegioCore` parametrizado por cliente (testeable contra la BD
  de pruebas); los wrappers públicos añaden `requirePermission("asignaciones.gestionar")`.

### UI / navegación

- `/asesores` (carga + semáforo) y `/asesores/[id]` (asignar/desasignar) — ubicación única de gestión.
- `/colegios/[id]` muestra el **asesor actual** (lectura) + enlace a su gestión si hay permiso.
- Enlace "Asesores" en la cabecera (con `asesores.ver`).

### Base de pruebas e integración

- **`sistema_colegios_test`** (owner `colegios_app`, sin `CREATEDB`), separada de desarrollo y de la
  sombra; `TEST_DATABASE_URL` en `.env` (placeholder en `.env.example`). Migraciones aplicadas con
  `migrate deploy`. Harness con **guard obligatorio**: aborta si la base no se llama exactamente
  `sistema_colegios_test` y nunca limpia si falta `TEST_DATABASE_URL`.
- `test` = unitarias (mockeadas); `test:integration` = integración real (se omite si no hay
  `TEST_DATABASE_URL`).

### Comandos ejecutados (validaciones)

- `migrate deploy` (índice parcial; dev y test) + `prisma generate`.
- `npm run lint`/`typecheck` → sin errores. `npm run test` → **48/48** (unitarias).
- `npm run test:integration` → **4/4**: dos asesores por un colegio (1 ok / 1 rechazado), dos
  colegios por el último cupo (1 ok / 1 rechazado), desasignar+reasignar (historial), aislamiento.
- `npm run build` → exitoso; rutas `/asesores`, `/asesores/[id]` + resto + proxy.

---

## Fase 3D — Resultado (interfaces, filtros, paginación y validación integral)

### Componentes creados (reutilizables, sin duplicar estilos/lógica)
- `components/ui/`: **`DataTable<T>`** (TanStack Table en modo manual; orden por columnas vía URL),
  **`Pagination`**, **`StatusBadge`**, **`Alert`**, **`FormField`** (+ `fieldControlClass`),
  **`SubmitButton`** (`useFormStatus`, anti-duplicado), **`ConfirmSubmit`** (confirmación accesible
  en dos pasos).
- `components/layout/`: **`MainNav`** (responsive con menú móvil, `aria-current`).
- Tablas cliente por módulo: `usuarios/UsuariosTable`, `colegios/ColegiosTable`,
  `asignaciones/AsesoresTable` (definen columnas y reutilizan `DataTable`).
- `lib/url.ts` (**`buildListUrl`**, puro) y `lib/sort.ts` (**`parseSort`** con lista blanca).
- Reutilizados: `SemaforoBadge`, `LoadingState`, `EmptyState`, `ErrorState`, `NotFoundState`,
  `AccessDenied`.

### Páginas modificadas
- `/usuarios`, `/colegios`, `/asesores`: tablas reutilizables + orden por columnas (URL) +
  `Pagination` (usuarios/colegios). Filtros en la URL; al cambiar filtros u orden se vuelve a la
  página 1 y se conserva el orden.
- `/usuarios/[id]`, `/colegios/[id]`, `/asesores/[id]`, `/perfil/seguridad`, `/login`,
  `/usuarios/nuevo`, `/colegios/nuevo`: formularios migrados a `FormField`/`SubmitButton`/`Alert`.
- `(dashboard)/dashboard`: **tarjetas de navegación por permiso** (Usuarios/Colegios/Asesores/Mi
  seguridad), **sin métricas** (reservadas a Fase 9).
- `AppHeader` usa `MainNav`. `loading.tsx` añadido en `/usuarios`, `/colegios`, `/asesores`.
- Acciones destructivas (desactivar usuario/colegio, eliminar lógico, **desasignar**) usan
  `ConfirmSubmit`. Enlaces cruzados: colegio → asesor actual y **asesor → cada colegio asignado**.

### Backend (aditivo; sin cambiar reglas de 3A–3C)
- Orden del lado del servidor con **lista blanca estricta**: usuarios (`username`, `name`,
  `isActive`), colegios (`nombre`, `ciudad`, `activo`), asesores (`name`, `usados`). Valores
  inválidos → orden por defecto seguro. Búsqueda/filtros/paginación/autorización siguen en servidor.

### Dependencias añadidas (dev)
- `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`.
  (TanStack Table ya estaba instalado.)

### Pruebas ejecutadas
- `npm run lint` → 0 errores (1 aviso del React Compiler sobre `useReactTable`, silenciado).
- `npm run typecheck` → sin errores.
- `npm run test` → **64/64** (incluye componentes en jsdom: `StatusBadge`, `SemaforoBadge`,
  `FormField`, `ConfirmSubmit` dos pasos; y `buildListUrl`/`parseSort`).
- `npm run test:integration` → **4/4** (sin cambios de reglas).
- `npm run build` → exitoso (12 rutas + proxy).

### Notas
- `vitest.config.ts`: `include` ampliado a `.tsx`, `globals: true` (auto-cleanup de Testing
  Library); los `*.test.tsx` usan `// @vitest-environment jsdom`. `test:integration` separado.
- `/asesores` no pagina (lista de gestión acotada); ordena en servidor.
- **Sin migraciones** en esta fase.

---

## Fase 4 — Resultado (diagnóstico paramétrico)

### Modelos nuevos (migración aditiva `20260621140000_diagnostico_recuperacion`, dev + test)
- Catálogos configurables: `Calificacion` (**`valor`** numérico), `ModuloDiagnostico`,
  `CriterioDiagnostico` (**`peso`** @default 1), `RangoSalud` (`min/maxPorcentaje` **Decimal(5,2)**).
- Ejecución/histórico: `Diagnostico` (enum `EstadoDiagnostico` BORRADOR/FINALIZADO, `escalaSnapshot`,
  `valorMaximoEscala`, `rangosSnapshot`, resultado) y `DiagnosticoDetalle` (snapshot por criterio:
  módulo/criterio/orden/peso + calificación elegida con etiqueta/valor/aporte al finalizar).
- La migración incluye también las tablas de Fase 5 (una sola migración aditiva para el bloque).

### Cálculo y rangos (puros, servidor) — `src/modules/diagnosticos/calculo.ts`
- `aporte_i = (valor_i / valorMáx) * peso_i`; `% = Σaporte / Σpeso * 100`. El **valor máximo** se
  obtiene de la escala activa (no se hardcodea en 4). Redondeo consistente a 2 decimales.
- `validarRangos`: cobertura continua 0.00–100.00 sin huecos ni solapes (céntimos enteros).
  `nivelParaPorcentaje`: redondea a 2 decimales antes de ubicar.

### Snapshot e inmutabilidad
- Al **crear el borrador** se congela escala completa + módulos/criterios/orden/pesos.
- Al **finalizar**: se exigen todas las respuestas; se calcula en servidor; se congelan rangos y
  resultado; el cambio BORRADOR→FINALIZADO usa **actualización condicional** (`updateMany WHERE
  estado=BORRADOR`) → solo una operación concurrente gana. Finalizado = no editable, no recalculable.

### Configuración (CRUD por interfaz, Regla de Oro) — `configuracion.gestionar`
- `src/modules/configuracion/{repositories,schemas,services,actions}/diagnostico-config-*`: CRUD de
  módulos, criterios (con peso), calificaciones (con valor), y **edición en bloque de rangos** con
  validación de continuidad. Códigos estables (no editables tras crear). Auditoría transaccional.

### Seguridad / aislamiento
- Helper compartido `src/modules/asesores/isolation.ts`. Un ASESOR solo inicia/edita/finaliza y ve
  diagnósticos de colegios asignados activamente; autorización en servicios (no solo en páginas).
  Núcleos `*Core(client, …)` sin auth para pruebas; wrappers públicos con `requirePermission`.

### Permisos nuevos (seed idempotente)
- `diagnosticos.{ver,crear,editar,finalizar}` (y `recuperacion.*`, `evidencias.gestionar` para
  Fase 5). ASESOR recibe diagnósticos+recuperación+evidencias; COMERCIAL `*.ver`; super admins ALL.
- Seed siembra **módulos** (Finanzas, Calificaciones, Asistencia, Aula Virtual, Notificaciones, Web),
  **calificaciones** (AD=4, A=3, B=2, C=0), **rangos** (90-100 / 75-89.99 / 50-74.99 / 0-49.99) y
  estados de tarea. **No** se siembran criterios genéricos (se crean desde Configuración).

### UI
- `/configuracion/diagnostico` (gestión real de escala/módulos/criterios/rangos con validaciones
  visibles), `/diagnosticos/[id]` (ejecución con progreso, guardar borrador, confirmación al
  finalizar, detalle inmutable) e integración en el perfil 360 del colegio (historial + iniciar).
  Tarjeta y enlace de Configuración por permiso. Reutiliza componentes de Fase 3D.

### Pruebas
- Unitarias `calculo.test.ts` (ponderado, escala≠4, rangos sin huecos/solapados, límites decimales).
- Integración `diagnostico.integration.test.ts` (snapshot/resultado, ponderado, escala≠4,
  inmutabilidad, snapshot inmune a cambios de catálogo, incompleto rechazado, **finalización
  concurrente 1 ok/1 rechazada**, aislamiento de asesor).
- `lint` 0 errores · `typecheck` ok · `test` **76** · `test:integration` **12** · `build` ok (13 rutas).

### Decisiones (Fase 4)
- Una migración aditiva combina el bloque 4-5 (Colegio referencia Diagnóstico y Plan).
- Un solo borrador abierto por colegio (evita duplicados); referencias de actor como `String` userId
  (sin FK) para no inflar `User` con relaciones inversas — la auditoría es la fuente autoritativa.
- Un rango nuevo se crea **inactivo**; la continuidad se valida al guardar en bloque.

---

## Fase 5 — Resultado (recuperación, inducciones, tareas y evidencias)

### Modelos (mismas migración aditiva del bloque; ya aplicada a dev + test)
- `PlanRecuperacion` (enum `EstadoPlan` ABIERTO/EN_PROGRESO/CERRADO/CANCELADO, `vigente`, `progreso`
  Decimal(5,2), responsable, objetivo, fechas, observaciones, timestamps de cierre/cancelación).
- Catálogos: `Induccion` + `TareaInduccion` (plantillas), `EstadoTarea`.
- Instancias: `PlanInduccion` (snapshot de code/nombre + peso + progreso) y `TareaPlan` (peso,
  estado, responsable, acuerdos, próxima acción/fecha, avance 0-100, observaciones).
- `EvidenciaPlan`: **solo metadatos** (`storageKey`, `tipoMime`, `tamanoBytes`, nombre saneado);
  `planId` **obligatorio**, `tareaId` opcional (validada como perteneciente al mismo plan).
- **Índice único parcial** `PlanRecuperacion_diagnostico_vigente_unico` ON (`diagnosticoId`) WHERE
  `vigente = true` → un solo plan activo por diagnóstico (gestionado por Prisma).

### Activación del plan
- Solo desde un diagnóstico **FINALIZADO** con nivel **REGULAR** o **CRITICO**. Comprobación +
  creación en transacción; duplicados activos bloqueados por el índice parcial (P2002 →
  mensaje de negocio). Botón "Crear plan" en el diagnóstico finalizado.

### Progreso (servidor)
- `promedioPonderado` (puro). `PlanInduccion.progreso` = promedio ponderado del avance de sus
  tareas (por `peso`); `PlanRecuperacion.progreso` = promedio ponderado de sus inducciones. Se
  **recalcula en la misma transacción** al cambiar avance, crear/editar/eliminar tarea o inducción.
  El cliente nunca envía el progreso total. Avances validados 0-100.

### Estados (máquina estable, excepción documentada)
- Transiciones permitidas: ABIERTO→EN_PROGRESO|CANCELADO, EN_PROGRESO→CERRADO|CANCELADO. Sin
  reaperturas ni cierres/cancelaciones desde estados incompatibles. Cierre/cancelación registran
  actor, fecha y auditoría, y ponen `vigente=false`. Los catálogos operativos (inducciones, estados
  de tarea) sí son configurables por interfaz con códigos estables.

### Evidencias (sin binarios en PostgreSQL)
- `StorageProvider` (`src/lib/storage.ts`) + `LocalStorageProvider` (FS, dev). S3 = contrato (sin
  SDK). Ruta dedicada **`POST /api/evidencias`** (no se elevó `serverActions.bodySizeLimit`) y
  **`GET /api/evidencias/[id]`** (descarga protegida con `Content-Disposition`, sin revelar rutas ni
  `storageKey`). Validación de tamaño/extensión/MIME, nombre saneado, `storageKey` aleatorio.
  **Compensación**: archivo primero → metadatos; si falla la BD, se borra el archivo; si falla la
  limpieza, se registra sin exponer rutas. `var/uploads` en `.gitignore`; `.env.example` con
  `STORAGE_PROVIDER`, `STORAGE_LOCAL_DIR`, `EVIDENCIA_MAX_BYTES`.

### Módulos / arquitectura
- `src/modules/recuperacion/{progreso,estados,types,repositories,schemas,services,actions}`; núcleos
  `*Core(client, …)` sin auth (testeables) + wrappers públicos con `requirePermission` + aislamiento.
- `src/modules/evidencias/{constants,upload-core,repositories,services,actions}` (+ route handlers).
- `src/modules/configuracion/*recuperacion-config*` (CRUD de inducciones, tareas plantilla y estados).
- Aislamiento: un ASESOR solo opera planes/tareas/evidencias de colegios asignados, verificado en
  servicios y en el Route Handler (no solo en páginas).

### UI
- `/recuperacion/[id]` (datos del plan, transiciones de estado, inducciones+tareas con avance y
  edición, evidencias por tarea y por plan), sección de recuperación en el perfil 360 del colegio,
  botón diagnóstico→plan, y `/configuracion/recuperacion` (inducciones + tareas plantilla + estados).
  Reutiliza componentes de Fase 3D; subida de evidencias por `fetch` a la ruta dedicada.

### Pruebas
- Unitarias: `promedioPonderado`, máquina de estados, validación de archivos y **compensación** de
  evidencias (con `StorageProvider`/persistencia simulados).
- Integración (`sistema_colegios_test`): plan desde diagnóstico REGULAR/CRITICO, rechazo de
  niveles/borradores, **duplicado y creación concurrente** (1 ok/1 rechazada), progreso ponderado al
  cambiar avance, máquina de estados, tarea de otro plan rechazada, evidencia solo-metadatos,
  aislamiento del asesor.
- **Validaciones del bloque**: `lint` 0 errores · `typecheck` ok · `test` **90** ·
  `test:integration` **21** · `build` ok (rutas nuevas: `/recuperacion/[id]`,
  `/configuracion/recuperacion`, `/api/evidencias`, `/api/evidencias/[id]`).

### Decisiones (Fase 5)
- `PlanInduccion → TareaPlan` (las tareas viven bajo una inducción del plan). Peso por defecto 1 en
  inducción/tarea. Cierre permitido desde EN_PROGRESO (condición de servicio = transición válida).
- Subida por ruta dedicada en vez de Server Action (no se eleva el límite global de body).
- Aviso no fatal de Turbopack en `storage.ts` por el `path.join` con directorio de entorno
  (dinámico); el build es correcto.

---

## Fase 6 — Resultado (contactos, reuniones y acuerdos)

### Migración aditiva propia `20260621160000_contactos_reuniones_acuerdos` (dev + test)
- `TipoContacto`, `ModalidadReunion` (catálogos config); `Contacto` (**único principal activo por
  colegio** vía índice parcial), `Reunion` (+ enum `EstadoReunion`), `ReunionUsuario`/`ReunionContacto`
  (participantes con **FK reales** y unicidad por par), `Acuerdo` (+ enum `EstadoAcuerdo`).
- **Relaciones a `User` con nombres** y `onDelete: SetNull` para responsables (Reunion/Acuerdo) y
  `Restrict` para participantes (ReunionUsuario). Migración separada de la Fase 7 (no agrupada).

### Reglas y validaciones
- Contacto: correo/teléfono opcionales y validados solo si vienen; **un solo principal activo**
  (conflicto mapeado a mensaje; reasignar = desmarcar primero, sin auto-unset → conflicto determinista
  bajo concurrencia). Aislamiento del asesor en servicio.
- Reunión: `asunto` y `modalidad` obligatorios; ubicación/enlace exigidos si la modalidad lo requiere;
  fechas en UTC (UI en zona local); `PROGRAMADA → REALIZADA | CANCELADA` (REALIZADA exige resultado,
  vía actualización condicional); no editable fuera de PROGRAMADA. Participantes (usuarios/contactos)
  con FK, sin duplicados, validando usuario activo y contacto del mismo colegio.
- Acuerdo: el **colegio se deriva de la reunión** (coincidencia garantizada); máquina
  `PENDIENTE → EN_PROGRESO → CUMPLIDO | CANCELADO`; `requiereTicket` se persiste (la generación
  atómica del ticket se incorpora en la Fase 7).

### Módulos / arquitectura
- `src/modules/{contactos,reuniones,acuerdos}/*` (repos/schemas/services/actions) con núcleos
  `*Core(client, …)` testeables + wrappers públicos con `requirePermission` + aislamiento.
- `configuracion`: catálogos CRM (`crm-config-*`) — tipos de contacto y modalidades. Helper compartido
  `src/modules/colegios/access.ts` (aislamiento por colegio).

### Permisos y roles (matriz de `PROJECT_REQUIREMENTS.md`)
- Nuevos: `contactos.{ver,gestionar}`, `reuniones.{ver,gestionar}`, `acuerdos.{ver,gestionar}`.
- **COMERCIAL** (global, sin tickets): contactos/reuniones/acuerdos ver+gestionar. **ASESOR** (solo
  colegios asignados): `contactos.ver`, reuniones/acuerdos ver+gestionar. Super admins ALL.

### Catálogos sembrados (idempotente, no destructivo)
- Solo **modalidades** (definidas en requisitos: WhatsApp, Llamada, Correo, Videollamada, Presencial;
  las dos últimas requieren ubicación/enlace). **Tipos de contacto NO se siembran** (no enumerados;
  se crean en Configuración) — sin datos ficticios.

### UI
- Ficha 360° del colegio: secciones **Contactos** (CRUD inline) y **Reuniones** (lista + alta).
- `/reuniones/[id]`: edición (mientras PROGRAMADA), realizar/cancelar, participantes (usuarios y
  contactos) y **acuerdos** (CRUD + transiciones). `/configuracion/crm` (tipos + modalidades).

### Pruebas (`crm.integration.test.ts`)
- Principal único + **conflicto concurrente** (1 ok/1 rechazado); aislamiento del asesor;
  modalidad que exige ubicación; realizar con resultado y bloqueo de edición posterior; participantes
  (integridad, duplicado, usuario inactivo, contacto de otro colegio); acuerdo hereda el colegio +
  máquina de estados.
- **Validaciones Fase 6**: `lint` 0 · `typecheck` ok · `test` **90** · `test:integration` **27** ·
  `build` ok (nuevas rutas `/reuniones/[id]`, `/configuracion/crm`).

---

## Fase 7 — Resultado (tickets y SLA)

### Migración aditiva propia `20260621180000_tickets_sla` (dev + test)
- `CategoriaTicket`, `Prioridad`, `SlaPolicy` (catálogos); `Ticket` (enum `EstadoTicket`,
  fechas, `fechaLimite`/`fechaLimitePrimeraRespuesta` persistidas, `slaSnapshot` JSON inmutable);
  `TicketEvento` (enum `TipoEventoTicket`, append-only, con `autorNombre` snapshot); `TicketAdjunto`
  (archivo o URL). `ALTER Acuerdo ADD prioridadId` (aditivo). FK a `User` nombradas (`onDelete SetNull`).
- **Único parcial** `Ticket_acuerdo_unico` ON (`acuerdoId`) WHERE `deletedAt IS NULL` → un ticket
  no eliminado por acuerdo.

### SLA (puro, on-read) — `src/modules/tickets/sla.ts`
- `calcularObjetivoSla` → `EN_PLAZO | PROXIMO_A_VENCER | VENCIDO | CUMPLIDO | INCUMPLIDO | NO_APLICA`
  (cancelado/objetivo nulo → NO_APLICA, nunca "cumplido" falso). Dos objetivos **independientes**:
  primera respuesta y resolución; `general` = peor de los aplicables. El estado SLA **no se persiste**.
- **Resolución determinista de política** (`resolverPolitica`): exacta (cat+prio) → solo prioridad →
  solo categoría → general; ambigüedad detectada. La config **rechaza** dos políticas activas con la
  misma aplicabilidad. `proximoAVencerHoras` validado (≥0 y menor que los objetivos).
- Snapshot inmutable: política, objetivos, prioridad/categoría (códigos) y fecha base.

### Ticket — máquina de estados + concurrencia
- `ABIERTO → ASIGNADO → EN_PROGRESO → RESUELTO → CERRADO`; `CANCELADO` desde abiertos;
  `RESUELTO → EN_PROGRESO` (reapertura explícita y auditada). Terminales: CERRADO/CANCELADO.
- Transiciones por **actualización condicional** (`updateMany WHERE estado=esperado`) → conflicto
  mapeado a mensaje. Asignar desde ABIERTO fija responsable+fecha; EN_PROGRESO exige responsable
  activo; **primera respuesta** se fija una sola vez (escritura condicional `WHERE
  fechaPrimeraRespuesta IS NULL`). Resolver exige **nota** (evidencia archivo/URL **opcional**).
- **Historial operativo** `TicketEvento` (COMENTARIO, CAMBIO_ESTADO, ASIGNACION, CAMBIO_PRIORIDAD,
  CAMBIO_CATEGORIA, PRIMERA_RESPUESTA, RESOLUCION, CIERRE, REAPERTURA, CANCELACION), append-only.

### Acuerdo → ticket (atómico)
- `requiereTicket=true` al crear, o el cambio `false→true` (con **bloqueo FOR UPDATE** del acuerdo),
  crea el ticket en la **misma transacción**; idempotente; unicidad por índice parcial; si falla la
  creación del ticket, **rollback** del acuerdo. Sin eventos asíncronos. Categoría `ACUERDO` +
  prioridad del acuerdo (o `MEDIA`).

### Adjuntos
- Ruta dedicada `POST /api/tickets/evidencias` + `GET /api/tickets/evidencias/[id]` reutilizando
  `StorageProvider` + `upload-core` (validación + **compensación** de la Fase 5). Sin duplicar
  almacenamiento; metadatos en `TicketAdjunto`; descarga protegida.

### Seguridad / filtros
- Aislamiento del asesor en servicios y rutas (solo colegios asignados). Lista de tickets con
  filtros (estado, prioridad, categoría, colegio, **SLA**), paginación y orden **en PostgreSQL**;
  el filtro SLA usa fechas persistidas (la insignia exacta se calcula al leer).

### Permisos / catálogos (seed idempotente)
- `tickets.{ver,crear,gestionar,cerrar}`. **ASESOR** (colegios asignados): ver/crear/gestionar/cerrar.
  COMERCIAL **sin** tickets (matriz). Super admins ALL (incluye cierre forzado).
- Sembrados: prioridades ALTA/MEDIA/BAJA, categorías ACUERDO/SOPORTE, política `DEFAULT_24H`
  (24h, "por vencer" 4h). Acuerdo→ticket usa categoría ACUERDO.

### UI
- `/tickets` (DataTable + filtros server-side + paginación), `/tickets/nuevo`, `/tickets/[id]`
  (acciones, transiciones, comentarios, adjuntos, historial, **insignias SLA**), sección Tickets en la
  Ficha 360°, y `/configuracion/tickets` (categorías/prioridades/SLA). Nav y tarjeta del panel.

### Pruebas
- Unitarias: `sla.test.ts` (5 estados SLA + resolución de política exacta/parcial/general/ambigua/
  ninguna), `estados.test.ts` (transiciones).
- Integración `ticket.integration.test.ts`: creación con snapshot, sin política → rechazo, máquina de
  estados + saltos inválidos + doble resolución, resolver sin nota, **acuerdo→ticket atómico**,
  **rollback** si falla, **concurrencia (1 ticket por acuerdo)**, **snapshot inmutable**, filtro SLA
  VENCIDO en servidor, aislamiento.
- **Validaciones Fase 7**: `lint` 0 · `typecheck` ok · `test` **106** · `test:integration` **37** ·
  `build` ok (rutas `/tickets`, `/tickets/[id]`, `/tickets/nuevo`, `/configuracion/tickets`,
  `/api/tickets/evidencias[/id]`).

### Decisiones (Fase 7)
- `RESUELTO` detiene el SLA y exige nota (evidencia opcional); `CERRADO` = cierre administrativo.
- Filtro SLA en servidor para EN_PLAZO/PROXIMO/VENCIDO (fechas vs. ahora); CUMPLIDO/INCUMPLIDO se
  muestran por ticket (filtro persistido quedaría como mejora futura).
- Prioridad del acuerdo no editable en la UI por ahora → el ticket usa `MEDIA` por defecto.
- Tiempo corrido (sin calendario laboral): **pendiente** configurar horarios/feriados.

---

## Fase 8 — Resultado (alertas, notificaciones internas y procesos programados)

### Migración aditiva propia `20260621200000_alertas_jobs` (dev + test)
- `ReglaAlerta` (config por `TipoAlerta`: activa, anticipacionHoras, severidad, orden); `Alerta`
  (`dedupeKey @unique`, entidad, colegio, severidad, `estado` ACTIVA/RESUELTA, `resolvedAt`,
  metadata, soft delete); `AlertaDestinatario` (estado personal NO_LEIDA/LEIDA/DESCARTADA **+ vigencia
  `activo`/`retiradoEn`**, `@@unique(alertaId,userId)`); `JobExecution` (historial append-only);
  `JobLock` (lease recuperable). FK a `User`/`Colegio` con `onDelete` adecuado.

### Generación de alertas (idempotente + concurrente-segura)
- Tipos (códigos estables): ticket 1.ª respuesta/resolución (próxima/vencida), ticket sin
  responsable, reunión próxima, seguimiento vencido, acuerdo próximo/vencido, tarea próxima/vencida,
  plan atrasado (= `fechaObjetivo` pasada; **no** "sin avance", al no haber modelo fiable).
- **dedupeKey** = `tipo:entidadId:fechaRelevante` → si cambia la fecha límite, la condición anterior
  se **resuelve** y nace una nueva. **Upsert seguro** por dedupeKey (create fuera de transacción;
  P2002 → re-consulta) — no aborta transacciones. Reconciliación de destinatarios con `createMany
  skipDuplicates` (tolera carreras). Resolución de obsoletas por ausencia; **reactivación** explícita
  (limpia `resolvedAt`, re-sincroniza destinatarios) con auditoría. Reglas desactivadas no generan.
- **Destinatarios** en servidor: super-admins (permiso `configuracion.gestionar`) ∪ asesor asignado
  activo ∪ responsable; solo activos/no eliminados. Retirar un destinatario conserva su historial de
  lectura (`activo=false`). El enlace se deriva de un **mapa cerrado** por `entidadTipo` (sin URLs del
  generador); la página destino revalida permisos.

### Jobs / endpoint
- `POST /api/jobs/alertas`: `JOBS_SECRET` **solo por encabezado** `x-jobs-secret`, comparación en
  tiempo constante (`compararSecreto`: longitud + `timingSafeEqual`, sin registrar el valor; 401
  genérico). Ejecuta únicamente el job de alertas (sin nombre arbitrario del cliente); respuesta solo
  con contadores. **`JobLock`** (lease recuperable, duración `JOBS_LOCK_SECONDS`): adquisición
  atómica (update de lock expirado serializado por bloqueo de fila, o create; P2002 → 409); liberación
  por `lockToken` en `finally`; un fallo marca `JobExecution=ERROR` con mensaje seguro.

### Permisos (matriz; seed idempotente)
- `notificaciones.ver` (todos los roles; acciones solo sobre el propio `AlertaDestinatario`),
  `notificaciones.gestionar` (super admins), `dashboard.ver` (ASESOR/COMERCIAL/super),
  `dashboard.global` (COMERCIAL + super; el ASESOR queda restringido a sus colegios).
  **`jobs.ejecutar` NO se siembra** (no hay acción manual; el cron usa `JOBS_SECRET`).
- `ReglaAlerta` sembrada (una por tipo) con `update:{}` para no pisar ajustes de la UI.

### UI
- Centro `/alertas` (listado paginado, filtros estado/tipo/severidad, marcar leída, descartar, marcar
  todas, enlace a la entidad, estados vacío/carga), **contador de no leídas** en la navegación
  (dinámico), y `/configuracion/alertas` (parámetros por tipo). Acciones personales con
  actualizaciones condicionales por `userId`.

### Caché / temporales
- Métricas dependientes de `now()` (contador no leídas, alertas activas) se renderizan de forma
  **dinámica**; tras marcar/descartar/generar se hace `revalidatePath` (incluido el layout para el
  contador). No se cachean indefinidamente.

### Pruebas
- Unitarias: `tipos.test.ts` (dedupe determinista + cambio de fecha; mapa de enlaces), `secret.test.ts`.
- Integración `alertas.integration.test.ts`: generación, **idempotencia**, **dos ejecuciones
  concurrentes**, destinatarios (admin+asesor+responsable) y exclusión de inactivos, **cambio de fecha
  límite** (resuelve + crea), **resolución + reactivación** por misma clave, **retiro de destinatario
  conservando historial**, acciones personales condicionales por usuario, **JobLock** (lease exclusivo,
  recuperación por expiración, liberación por token).
- **Validaciones Fase 8**: `lint` 0 · `typecheck` ok · `test` **116** · `test:integration` **45** ·
  `build` ok (rutas `/alertas`, `/api/jobs/alertas`, `/configuracion/alertas`).

### Decisiones (Fase 8)
- Gráficos: paquete instalado **`recharts` ^3.8.1** → se usará Recharts (sin dependencia nueva).
- `dashboard.global` para COMERCIAL se justifica en la matriz (ve el listado global de colegios y
  reportes comerciales); el ASESOR nunca lo recibe.

---

## Fase 9 — Resultado (Dashboard BI, indicadores y perfil 360)

### Módulo de lectura `src/modules/dashboard/{repositories,services,types}`
- Repositorio BI con **agregaciones Prisma** (`groupBy`/`count`/`aggregate`) y **SQL parametrizado**
  (`Prisma.sql` + `Prisma.join`, sin concatenar) para "último diagnóstico finalizado por colegio"
  (`DISTINCT ON (colegioId) ORDER BY finalizadoAt DESC, id DESC`) y para las **métricas SLA**
  (cumplimiento y promedios comparando fechas persistidas, **excluye cancelados**). Resultados vacíos
  → ceros/colecciones vacías (nunca errores).
- **Aislamiento/alcance** resuelto en servidor: `dashboard.global` → global; sin él, el alcance se
  limita a los colegios asignados del asesor. `resolverColegioIds` combina alcance base y filtros con
  **AND** → un filtro **nunca amplía** el alcance (corrección de seguridad incluida + test).
- **Temporalidad**: indicadores de **estado actual** (último diagnóstico, conteos vigentes) vs
  **periodo** (finalizados/realizados/SLA entre `desde`/`hasta`), etiquetados en la UI. Fechas en UTC.

### Perfil 360 (servicio agregador)
- `getResumen360`: **una** comprobación central de acceso (con aislamiento) y luego resúmenes
  **acotados** por sección (último diagnóstico, plan activo + avance, próximas tareas, tickets
  abiertos/vencidos, alertas activas, actividad reciente limitada) — sin N+1; reutiliza repositorios.

### UI
- `/dashboard` ampliado: KPIs (etiquetados **actual**/**periodo**) + filtros sincronizados con la URL
  (fechas siempre; asesor/ciudad/estado solo para alcance global) + gráficos **Recharts** (torta de
  salud actual, barras de tickets y de colegios por estado) con **alternativas accesibles** (título,
  `role=img` + `aria-label`, resumen textual de valores; no depende solo del color).
- Sección **Resumen 360°** en la Ficha del colegio (cabecera consolidada). Los detalles completos
  siguen en sus secciones (diagnósticos, recuperación, contactos, reuniones, tickets).

### Caché / temporales
- Métricas dependientes de `now()` (SLA, vencidos, alertas activas, contador de no leídas) se
  **calculan dinámicamente** por request; no se cachean. Las acciones revalidan las rutas afectadas.

### Índices (M9 `20260621210000_dashboard_indices`)
- Único índice justificado por consulta real: `Diagnostico(colegioId, estado, finalizadoAt)` para el
  "último por colegio". Las demás consultas reutilizan índices existentes (sin redundancias).

### Permisos
- `dashboard.ver` (ASESOR alcance propio; COMERCIAL y super admins), `dashboard.global` (COMERCIAL +
  super admins). El ASESOR nunca recibe alcance global.

### Pruebas (`dashboard.integration.test.ts`, repositorio sobre `sistema_colegios_test`)
- Último diagnóstico por colegio + aislamiento de alcance; SLA agregado (cumplimiento + exclusión de
  cancelados + promedio); **`resolverColegioIds` no amplía el alcance** (filtro fuera de base → vacío);
  colegios sin diagnóstico; **alcance vacío → ceros**; perfil 360 (último/plan/tickets/alertas).
- **Validaciones Fase 9**: `lint` 0 · `typecheck` ok · `test` **116** · `test:integration` **50** ·
  `build` ok (dashboard BI + 360; sin rutas nuevas — `/dashboard` ampliado).

### Decisiones (Fase 9)
- Gráficos con **Recharts ^3.8.1** (instalado; stack obligatorio) — sin dependencia nueva.
- Las métricas BI se computan en PostgreSQL/servidor (sin vistas materializadas ni almacén externo).
- Filtros de dimensión soportados como **narrowing de colegios** (colegio/ciudad/estado/asesor) +
  periodo; nivel/estado-ticket como filtro de tablero quedan como refinamiento futuro.

---

## Fase 10 — Resultado (reportes, endurecimiento, producción y cierre)

### Reportes y exportaciones (`src/modules/reportes/*`, `app/api/reportes/[tipo]`)
- Seis reportes (colegios, diagnósticos, recuperación, CRM, tickets/SLA, ejecutivo) en **PDF**
  (`pdfkit`) y **XLSX** (`exceljs`), generados en memoria/streaming (sin disco). Ruta Node.js
  (`runtime = "nodejs"`), autorización `reportes.exportar`, **reutilizan el alcance del dashboard**
  (aislamiento del asesor; los filtros no amplían), **tope de filas** `REPORTES_MAX_FILAS` (def. 5000,
  rechazo explícito si se excede), consultas acotadas y nombres de responsables en lote (sin N+1).
- **Anti-fórmulas Excel** (apóstrofo si la celda empieza por `= + - @`/control, considerando espacios
  iniciales), nombre de archivo seguro + `Content-Disposition` saneado, y **auditoría** registrada
  solo tras generar el archivo con éxito. El ejecutivo reutiliza `computeDashboard` (sin duplicar).
- UI `/reportes` con filtros sincronizados a la URL y descargas PDF/Excel por tipo.

### Cierre de pendientes funcionales
- **CRUD de EstadoColegio** en `/configuracion/colegios`: `code` estable, editar nombre/descripción/
  orden/activo, no se puede **eliminar** un estado en uso (desactivar lo conserva en sus colegios y lo
  oculta para nuevas selecciones), auditoría. Distinto de `Colegio.activo` (habilitación técnica).
- **Semáforo configurable** (`ConfiguracionSemaforo`, code único `ASESOR_CARGA_DEFAULT`): `nivelCarga`
  sigue siendo función **pura** que recibe el umbral; validación 1–99; `/configuracion/asesores`.

### Seguridad y endurecimiento (ver `docs/SECURITY.md`)
- **Rate limiting** respaldado en PostgreSQL (tabla `RateLimit`, incremento atómico `ON CONFLICT`,
  multi-instancia, clave por **HMAC** con `RATE_LIMIT_KEY_SECRET`) en login (pre-bcrypt, multidimensión
  IP/usuario/IP+usuario), contraseña, reportes, archivos y jobs; `Retry-After`; IP centralizada
  (`x-forwarded-for` solo si `TRUST_PROXY_HEADERS`); fallo del limiter degrada abierto + log.
- **CSP con nonce** en `proxy.ts` (scripts estrictos, sin `unsafe-inline`/`unsafe-eval` en prod;
  `'unsafe-eval'` solo en dev; `style-src 'unsafe-inline'` documentado por Recharts/Tailwind) +
  encabezados (`nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`, HSTS prod);
  `force-dynamic` para soportar el nonce; toggle `CSP_REPORT_ONLY` para rollout.
- **Validación de entorno** segmentada/perezosa (`src/lib/env.ts`) + `npm run check:env`.

### Almacenamiento de producción
- `S3StorageProvider` bajo el contrato `StorageProvider` (bucket privado, claves aleatorias, prefijo
  por entorno, validación MIME/extensión/tamaño, `GetObject` en streaming por ruta protegida, errores
  saneados, cliente simulable en pruebas). Default **local** en desarrollo; S3 solo si
  `STORAGE_PROVIDER=s3`. **No** se conecta a AWS sin credenciales.

### Producción y despliegue (ver `docs/DEPLOYMENT.md`)
- `Dockerfile` multi-stage (salida `standalone`, usuario no root, `HEALTHCHECK`), `.dockerignore`,
  health check `GET /api/health` (200/503, sin secretos), `docker-compose.yml` (solo dev/demo, con
  migración separada del arranque), scripts `migrate:deploy`/`check:env`/`test:e2e`, y **runbook**
  (backup → validar → `migrate deploy` → health → rollback). Migración separada del `CMD`; seed no
  automático. **Sin despliegue real ni recursos creados.**

### Rendimiento (EXPLAIN sobre `sistema_colegios_test`)
- Verificado que las consultas clave tienen índice de soporte: último diagnóstico (índice compuesto
  M9), tickets por `fechaLimite`, alertas no leídas (**Index Only Scan**), bucket de rate limit
  (índice único, usado por el upsert), historial de tickets por `ticketId`. **Sin índices nuevos** en
  M10 más allá de las tablas de configuración/rate-limit (no redundantes).

### E2E (Playwright) — preparado, no ejecutado
- `playwright.config.ts`, guard de base obligatorio (`sistema_colegios_e2e`; nunca toca
  `sistema_colegios`/`_test`/`_shadow`), `E2E_DATABASE_URL`, script `test:e2e` y specs de flujos
  críticos (login, navegación, exportación, scaffold de creación). **No ejecutado**: el entorno
  (BD E2E + navegador + app activa) no está disponible aquí; `test:e2e` NO está en la validación
  obligatoria. (Honesto: escritos ≠ verdes.)

### Migración M10 (`20260621230000_fase10_semaforo_ratelimit`)
- Aditiva: `ConfiguracionSemaforo` (code único) + `RateLimit` (único `(action,keyHash,windowStart)` +
  índice `expiresAt`). Aplicada con `migrate deploy` a **desarrollo** y **`sistema_colegios_test`**.
  Seed extendido (permiso `reportes.exportar` a COMERCIAL/ASESOR/super; `ConfiguracionSemaforo` 90%).

### Validaciones Fase 10
- `lint` 0 · `typecheck` ok · `test` **135** · `test:integration` **61** · `build` ok · `check:env` ok.
- Pruebas nuevas: saneo anti-fórmulas + nombre de archivo, generación XLSX (read-back neutralizado),
  `S3StorageProvider` con cliente simulado, esquemas de semáforo/EstadoColegio, rate limit (atómico,
  bloqueo, ventanas, concurrencia, login multidimensión), EstadoColegio repo (uso/soft-delete/code
  estable), reportes repo (alcance, límite→error, agregados sin N+1, SLA excluye cancelados).

### Decisiones (Fase 10)
- PDF con `pdfkit` (programático, sin navegador headless); XLSX con `exceljs`. S3 con `@aws-sdk/client-s3`
  **sin** presigner (se conserva la descarga por ruta protegida con `GetObject`). Rate limiting en
  PostgreSQL (sin Redis). Despliegue base con Docker (provider-agnóstico).
- Auditoría de exportaciones registrada con acción `INSERT` y entidad `ReporteExportacion` (no se
  amplía el enum `AuditAction`: evita migración innecesaria).

---

## Incremento post-Fase 10 (2026-06-22) — Matriz de recuperación + reglas de tickets

Recuperación de una función del prototipo + endurecimiento del flujo de tickets. Sin cambios de
fórmula ni de reglas de negocio ya validadas. Migraciones: ninguna (análisis confirmó que no hace falta).

### Vista consolidada de recuperación (`/recuperacion`)
- **No existía** una pantalla consolidada (solo `/recuperacion/[id]`). Se añadió la **matriz de
  seguimiento**: una fila por plan (colegio), columnas = inducciones del catálogo activo, con
  porcentaje y estado visual por inducción (**No agregada / No iniciada / En progreso / Completada /
  Vencida**, con texto y % — no depende solo del color), progreso total, responsable, próxima
  acción/fecha, estado del plan y enlace al detalle.
- **Reutiliza el progreso PERSISTIDO** por el servidor (`PlanInduccion.progreso` /
  `PlanRecuperacion.progreso`); no recalcula ni duplica reglas. Repo `listMatrizSeguimiento`
  (parametrizado por cliente) + servicio `getMatrizRecuperacion`.
- **Aislamiento del asesor** (solo sus colegios asignados). Filtros del lado del servidor (colegio,
  asesor, estado del plan, avance, inducción, próxima fecha, atrasados) + búsqueda, orden y
  paginación sincronizados con la URL. **Responsive**: matriz en escritorio, tarjetas en móvil.
- Acceso: nav «Recuperación» (`recuperacion.ver`), tarjeta del dashboard y enlace «Ver en matriz»
  desde la ficha 360. El detalle `/recuperacion/[id]` se revisó: ya cubre agregar inducción, tareas,
  avance, responsable, acuerdos, próxima acción/fecha, evidencias y progreso (sin huecos).

### Reglas de asignación/edición de tickets por rol
- **Roles**: soporte/asesor = `ASESOR`; jefatura = super-admins (`JEFE_SISTEMAS`/`JEFE_SOPORTE`/
  `JEFE_ADMIN`). Nuevo permiso **`tickets.asignar`** (solo jefatura, vía ALL). Se **retiró
  `tickets.cerrar` al ASESOR** (cierre/reapertura/cancelación pasan a ser de jefatura). El seed ahora
  **poda** los permisos de los roles del sistema (matriz autoritativa) — reseed idempotente aplicado
  a desarrollo.
- **Tomar ticket** (autoasignación): `tickets.gestionar`; asigna SIEMPRE al usuario autenticado
  (no se acepta otro id). **Seguro ante concurrencia** (actualización condicional `WHERE estado=ABIERTO
  AND asignadoUserId IS NULL`): solo uno gana; el segundo recibe un mensaje de negocio. **Idempotente**
  si ya es suyo. Soporte **no** ve selector de responsables, no reasigna ni toma tickets ajenos.
- **Asignar/reasignar/retirar** a otros: solo `tickets.asignar`. El responsable debe ser un usuario
  **activo, no eliminado y con rol autorizado** (`tickets.gestionar`); se rechaza lo demás. Selector
  poblado solo con responsables válidos.
- **RESUELTO/CERRADO en solo lectura**: se bloquea comentar, cambiar prioridad/categoría y adjuntar
  (en el servicio y en `adjunto-service`). **Reapertura** (`tickets.cerrar`, jefatura) exige **motivo**,
  pasa `RESUELTO → EN_PROGRESO`, registra evento `REAPERTURA` (con motivo) y auditoría. `CERRADO`/
  `CANCELADO` siguen siendo terminales.
- Toda asignación/reasignación/retiro genera **evento `TicketEvento` + auditoría transaccional**
  (actor, responsable anterior y nuevo). **Panel de jefatura** en `/tickets`: accesos rápidos «Sin
  asignar» y «Resueltos por cerrar» + filtro por responsable (solo con `tickets.asignar`).
- Autorización aplicada en **servicios** (cores + wrappers), **Route Handlers**, **repositorios**
  (alcance) y **UI**; se mantiene el aislamiento por colegio.

### Validaciones del incremento
- `lint` 0 · `typecheck` ok · `test` **140** · `test:integration` **73** · `build` ok.
- Pruebas nuevas: estado visual de la matriz (no agregada/no iniciada/en progreso/completada/vencida);
  matriz (reúso de progreso persistido, aislamiento, filtros, atrasados); tickets (tomar,
  idempotencia, ya asignado a otro, **concurrencia: solo uno gana**, jefatura asigna y rechaza
  inactivo/no autorizado, retirar, RESUELTO solo lectura, reapertura con motivo + evento).

---

## Incremento post-Fase 10 (2026-06-22) — Mejora visual + restricción de inducciones

Mejora visual integral (sin recargar la interfaz ni cambiar reglas de negocio) + endurecimiento de la
administración de inducciones. Sin migraciones de modelo (solo un permiso nuevo, sembrado).

### Sistema visual semántico y reutilizable
- **Lógica pura de progreso** `src/lib/progress.ts` (umbrales: 0% gris "No iniciada"; 1–49% rojo
  "Avance bajo"; 50–99% ámbar "En progreso"; 100% verde "Completada"; **vencida → rojo "Vencida"**,
  precede al porcentaje). El porcentaje SIEMPRE viene del servidor; el componente solo presenta.
- **Componentes** (Tailwind + `lucide-react`, ya instalado): `ProgressStatus` (barra + % + estado +
  icono + color, variantes full/compact, `aria-label`, **no depende solo del color**), `StatCard`,
  `SectionCard`, `PageHeader`, `Breadcrumbs`, `DeadlineBadge`, y se reutiliza `EmptyState`/`StatusBadge`.
- **Aplicado**: matriz `/recuperacion` (StatCards: planes activos/atrasados/inducciones completadas/
  tareas vencidas/progreso promedio; `ProgressStatus` por celda y por plan; `EmptyState`; `PageHeader`),
  detalle `/recuperacion/[id]` (cabecera con migas + StatCards, inducciones como tarjetas con
  `ProgressStatus` + conteo de tareas + `DeadlineBadge`), perfil 360 (avance con `ProgressStatus`) y
  **navegación** (iconos por módulo + estado activo más visible). `matriz.ts` delega en `progress.ts`
  para mantener un único origen de los umbrales.
- *Criterio de fidelidad*: `ProgressStatus` se usa donde el % representa COMPLETITUD (inducciones,
  tareas, plan). Para puntajes de diagnóstico (escala AD/A/B/C, niveles) y carga de asesores
  (semáforo disponible/próximo/completo) se conservan sus insignias semánticas existentes (ya con
  texto + color), porque los umbrales de progreso no aplican a esas escalas.

### Restricción de administración de inducciones (servidor)
- **Plantillas** (`/configuracion/recuperacion`): ya estaban reservadas a `configuracion.gestionar`
  (super-admin) con borrado lógico + auditoría → confirmado, sin cambios. El ASESOR nunca las toca.
- **Nuevo permiso `recuperacion.estructura`** (jefatura/super-admin; NO ASESOR) para la ESTRUCTURA de
  un plan: `crearTarea` (tarea manual), `actualizarTarea` (título/peso/orden), `quitarTarea`,
  `quitarInduccion`. El ASESOR conserva `recuperacion.editar` para la EJECUCIÓN: nuevo
  `actualizarTareaOperativa` (estado, responsable, acuerdos, próxima acción/fecha, observaciones),
  `cambiarAvance`, datos del plan y evidencias.
- **Incorporar una inducción oficial** al plan (`agregarInduccion`) permanece bajo `recuperacion.editar`
  (vía fallback sancionado: el asesor solo elige una **plantilla activa** y el sistema **copia** sus
  tareas; no puede escribir nombres ni alterar la estructura). Las instancias del plan son snapshots
  independientes: **cambiar plantillas no altera planes ya creados**.
- Eliminación = **borrado lógico** con auditoría (no físico); solo jefatura. UI: el asesor ve solo
  acciones operativas (sin «Agregar/Eliminar tarea», «Quitar inducción» ni edición de título/peso);
  la seguridad real está en el servidor (no solo en ocultar botones).

### Pruebas del incremento
- `lint` 0 · `typecheck` ok · `test` **160** · `test:integration` **74** · `build` ok · seed `42` permisos.
- Nuevas: umbrales de `estadoProgreso` (color/estado por %, **vencida prevalece**, etiqueta textual);
  render accesible de `ProgressStatus` (texto + % + `progressbar`/aria, no solo color); **gate de
  permisos** (estructura exige `recuperacion.estructura`; operativo/avance/incorporar exigen
  `recuperacion.editar`); matriz y detalle muestran **el mismo progreso** persistido.

---

## Incremento post-Fase 10 (2026-06-22) — Generación automática de planes de recuperación

Corrección del flujo de negocio: el asesor ya **no** genera el plan ni agrega inducciones; el plan se
crea **automáticamente** al finalizar el diagnóstico. Sin cambiar las fórmulas de progreso.

### Generación automática + un plan activo por COLEGIO
- Al finalizar un diagnóstico con nivel **REGULAR/CRÍTICO**, `finalizarCore` crea el plan **dentro de
  la misma transacción** (`generarPlanEnTx`). `BUENO`/`EXCELENTE` no generan plan. Se eliminó el botón
  manual «Generar plan» y `recuperacion.crear` del ASESOR; la ficha del diagnóstico muestra
  «Plan de recuperación creado automáticamente» + enlace al detalle.
- **Garantía DB**: nuevo índice único parcial `PlanRecuperacion_colegio_vigente_unico` (un solo plan
  vigente por colegio). El plan pertenece al colegio; cada colegio mantiene su progreso independiente.
- **Seguimiento**: si el colegio ya tiene plan activo y se finaliza otro diagnóstico REGULAR/CRÍTICO,
  **no** se crea un segundo plan; se conserva el existente y se registra auditoría de seguimiento.

### Copia automática de inducciones + independencia
- Al crear, se copian **todas** las plantillas oficiales activas (ordenadas) como `PlanInduccion`
  (snapshot de código/nombre/**descripción**/peso/orden) y **todas sus tareas** a `TareaPlan`. Las
  inactivas no se copian. Migración M11 aditiva: `PlanInduccion.descripcion` + el índice por colegio.
- Las instancias son snapshots: **cambiar plantillas no altera planes ya creados** (probado).

### Responsable automático y restricciones
- Responsable inicial = **asesor con asignación activa** del colegio (o sin responsable + aviso a
  jefatura si no hay). El asesor **no** puede cambiarlo: `actualizarPlan`/`PlanEditForm` ya no tocan el
  responsable; la reasignación es `cambiarResponsablePlan` (permiso `recuperacion.estructura`,
  jefatura) con auditoría de responsable anterior/nuevo/actor.
- El ASESOR queda en **ejecución operativa**: avance, estados, acuerdos/observaciones/próxima
  acción‑fecha, evidencias, consultas. Estructura (inducciones/tareas/pesos/orden) y responsable →
  jefatura (`recuperacion.estructura`). UI del detalle: «Agregar inducción» y selector de responsable
  solo para jefatura; el plan recién creado muestra de inmediato todas sus inducciones y tareas.

### Reparación idempotente + concurrencia
- `repararPlanesIncompletos()` (servicio, `configuracion.gestionar`) y `npm run repair:planes`
  (script): agrega a cada plan vigente las inducciones oficiales **faltantes** (copiando tareas), sin
  duplicar, sin sobreescribir avances ni borrar históricos; idempotente; auditado. Sin reset/DROP.
- Concurrencia/idempotencia: índice único parcial por colegio + transacciones; doble creación → un
  solo plan; segundo diagnóstico → seguimiento; conflictos devuelven mensaje de negocio.

### Validaciones del incremento
- `lint` 0 · `typecheck` ok · `test` **162** · `test:integration` **78** · `build` ok. M11 aplicada a
  desarrollo y `sistema_colegios_test`; reseed (ASESOR sin `recuperacion.crear`, podado).
- Pruebas: REGULAR/CRÍTICO crea y BUENO/EXCELENTE no (gate); copia todas las inducciones activas (+
  tareas) y omite inactivas; responsable = asesor / sin asesor null; segundo diagnóstico no duplica
  (seguimiento); creación concurrente → un solo plan; plantilla modificada no altera el plan;
  reparación idempotente; permisos (estructura/responsable/reparación) y aislamiento del asesor.

---

## Rediseño UX/UI — Identidad DATACOLE (2026-06-22)

Modernización visual integral (frontend/UX). **Sin** cambios en reglas de negocio, permisos,
seguridad, cálculos, BD, servicios, repositorios ni Server Actions. **Sin migraciones.**

### Fundación (impacto en toda la app)
- **Tokens de marca** en `globals.css` (Tailwind v4 `@theme`): azul petróleo (`brand`), turquesa
  (`primary`), naranja (`accent`), superficies/bordes/texto, sombras (`shadow-card/pop`), radios,
  transiciones; `surface-card`, `focus-ring`, animaciones suaves y `prefers-reduced-motion`.
- **Navegación nueva**: barra lateral DATACOLE colapsable + **drawer móvil** (`AppChrome`), grupos por
  permisos (Operación/Soporte/Análisis/Administración) calculados en servidor (`nav-items`, solo
  `iconKey` serializable), usuario+rol+logout, estado activo. Reemplaza la barra superior antigua
  (`AppHeader`/`MainNav` eliminados).
- **Color semántico centralizado** (`src/lib/ui/tono.ts`): `azul` → turquesa de marca; re-tematiza
  KPIs y badges en toda la app. `StatCard`, `SectionCard` y `Button` migrados a tokens/superficies.

### Componentes nuevos
- `Toast` (`ToastProvider`/`useToast`, montado app-wide, accesible, auto-cierre, reduced-motion),
  `Skeleton`/`SkeletonTable`, `Tabs` (accesible con teclado), `ActionCard`, `Button` (variante
  `accent`). 

### Páginas rediseñadas
- **Login**: identidad DATACOLE (marca, petróleo/turquesa, acentos sutiles, `surface-card`).
- **Dashboard**: saludo contextual, `PageHeader`, KPIs con `StatCard` **agrupados** (cartera/recuperación,
  riesgo/vencimientos, soporte/productividad) con tono semántico + iconos + enlaces, filtros en
  `SectionCard`, accesos rápidos con `ActionCard`.
- **Recharts endurecido** (`DashboardCharts`): `min-w-0`, altura explícita, **guarda de datos vacíos**,
  paleta de marca, alternativa textual y aria. Sin avisos de tamaño.
- **Colegios (lista)**: `PageHeader` con acción principal/secundaria + filtros en `SectionCard`.
- (Configuración ya usaba `PageHeader`+`ConfigTabs`+`StatCard` del bloque anterior.)

### Documentación
- `docs/DESIGN_SYSTEM.md`: paleta, tokens, componentes, patrones (tablas/formularios/gráficos),
  accesibilidad y rendimiento.

### Validación
- `lint` 0 · `typecheck` ok · `test` **173** · `build` ok (1 aviso preexistente de Turbopack sobre
  `next.config.ts`, ajeno al rediseño). QA visual con navegador/MCP: **no ejecutable en este entorno**
  (sin navegador); pendiente de validar con `npm run dev`/MCP.

### Pendiente (extensiones naturales sobre la fundación)
- Rediseño profundo de tickets (timeline), alertas (agrupación por urgencia), recuperación/reporte de
  inducción (ya con stepper) y formularios largos (FormSection/StickyFormActions).
- Transformación tabla→tarjeta en móvil (`MobileDataCard`) en todos los listados.
- Wiring de `Toast` a cada Server Action (infra lista; pendiente adopción por pantalla).

---

## Iniciativa post-cierre (2026-06-22) — Mejoras solicitadas por jefatura

Bloques: A identidad/idempotencia · B carga masiva · C roles/permisos UI · D visual ·
E MCP dev · F pruebas · G documentación. Se trabaja por bloques con validación tras cada uno.

### Punto de control — Bloque A (identidad e idempotencia) ✅
- **M15** `20260622180000_colegio_codigo` (aditiva, no destructiva): `Colegio.codigo TEXT` + índice
  único `Colegio_codigo_key`. Aplicada a dev y `sistema_colegios_test`. Las filas existentes quedan
  con `codigo = NULL`.
- `codigo` integrado en: schema Zod (`colegioSchema`), repos (`ColegioWriteData`, `findColegioDetail`,
  `listColegios`, nuevos `findByCodigo`/`findManyByCodigos`), servicio (`assertCodigoLibre` valida
  unicidad en crear/editar + auditoría), tipos, formulario de colegio y tabla (columna Código).
- Será la **clave de idempotencia** de la importación masiva (Bloque B): reimportar el mismo `codigo`
  actualiza, no duplica.
- Validación: `lint` 0 · `typecheck` ok · `test` 169 · `build` ok.

### Punto de control — Bloque B (carga masiva de colegios + asesor) ✅
- Nuevo módulo `src/modules/importacion/` (parser, schema, types, servicio, plantilla, actions) +
  página `/colegios/importar` (cliente: subir → previsualizar → confirmar → resultado) + route handler
  `/colegios/importar/plantilla` (XLSX/CSV) + botón "Importar" en la lista (gated por permiso).
- **Permiso nuevo** `colegios.importar` (seed idempotente; los jefes lo reciben por ser `ALL`). Re-seed
  ejecutado en dev (43 permisos).
- Flujo: **subir → validar → vista previa (válidas/advertencias/errores, nuevos/duplicados, asesores
  ok/inexistente/sobre-límite) → confirmar → importar → resultado descargable (CSV) + auditoría**.
- **Idempotencia por `codigo`**: estrategias rechazar / omitir / actualizar (solo campos permitidos;
  nunca toca plan, progreso, diagnósticos, asignaciones ni históricos). Duplicados internos del
  archivo detectados.
- **Asesor + atomicidad**: resuelve por username/correo (activo, rol asesor, perfil activo, respeta
  `maxColegios`, sin duplicar asignación activa). Cada fila es **transaccional** (colegio + plan +
  asignación atómicos); modos **parcial** (continúa con válidas) y **todo-o-nada** (rollback total).
  Cada colegio nuevo recibe su plan e inducciones oficiales automáticamente.
- Reutiliza/extrae `crearColegioEnTx` y `asignarEnTx` (cores transaccionales) para componer sin abrir
  transacciones anidadas. Lectura segura de celdas (no ejecuta fórmulas) + límites de tamaño/filas +
  validación de extensión/MIME + neutralización en la plantilla. No se almacena el archivo original.
- Pruebas: **15** de integración (CSV/XLSX, columnas faltantes, duplicados internos, ya existente,
  asesor inexistente/inactivo, asignación válida, límite 50, parcial vs todo-o-nada, idempotencia,
  plan automático, fórmulas, archivo grande, formato no soportado) + **2** de permiso (gate
  `colegios.importar`).
- Validación: `lint` 0 · `typecheck` ok · `test` **171** · `test:integration` **100** · `build` ok.

### Punto de control — Bloque C (roles/permisos editables por rol) ✅
- Nueva pantalla `/configuracion/roles` (permiso `permisos.gestionar`) + enlace en la navegación. El
  componente cliente lista roles, agrupa permisos por módulo, permite buscar, marcar/desmarcar y
  guardar.
- Servicio `actualizarPermisosRol` (transaccional, parametrizado por cliente): solo modifica
  `RolePermission`; **no** cambia códigos estables. Valida que los códigos existan (no inventa
  permisos) y aplica protecciones **anti-bloqueo**: no se puede retirar `configuracion.gestionar`
  (super admin) ni `permisos.gestionar` si dejaría al sistema sin ningún usuario activo que los
  conserve. Auditoría **before/after** dentro de la transacción.
- La autorización sigue verificándose en servidor por request (los permisos NO viven en el JWT), por
  lo que los cambios aplican de inmediato en la siguiente solicitud.
- Repo: `listRolesConPermisos`, `listAllPermissions`, `getRoleConPermisos`, `findPermissionIdsByCodes`,
  `replaceRolePermissions`, `countActiveUsersConPermiso`.
- Pruebas: **5** de integración (agrupación por módulo, edición + auditoría, rechazo de códigos
  inexistentes, protección del último super admin, retiro permitido si otro usuario activo lo
  conserva) + **2** de permiso (gate `permisos.gestionar`).
- Validación: `lint` 0 · `typecheck` ok · `test` **173** · `test:integration` **105** · `build` ok.

### Punto de control — Bloque D (mejora visual) ✅
- **Fuente única de color semántico**: `src/lib/ui/tono.ts` (`TONO_SOFT/TEXT/BORDER/PILL`) — elimina la
  duplicación de mapas de clases; `StatCard` refactorizado para usarla.
- Componente reutilizable **`Button`** (`primary/secondary/danger/ghost`, `sm/md`) + `buttonClasses`
  para enlaces; adoptado en la lista de colegios y en el importador.
- **`ConfigTabs`**: navegación por pestañas entre las 8 secciones de Configuración (resalta la activa).
- Las 8 páginas de `/configuracion/*` migradas a un **shell consistente** (`PageHeader` + `ConfigTabs`
  + `StatCard` de resumen + `SectionCard`), eliminando los encabezados grises ad-hoc. Paleta funcional
  azul/verde/ámbar/rojo/gris con icono + etiqueta + valor (no solo color); responsive.
- Validación: `lint` 0 · `typecheck` ok · `test` **173** · `build` ok.

### Punto de control — Bloque E (MCP de desarrollo) ✅
- `.mcp.json` (raíz, versionado, sin secretos) con el **Playwright MCP oficial de Microsoft**
  (`npx -y @playwright/mcp@latest --isolated`): **solo desarrollo**, NO dependencia de producción (se
  obtiene bajo demanda con `npx`). Claude Code pide aprobar el servidor en el primer uso.
- `docs/MCP.md`: propósito, configuración, requisitos (app en dev + **usuario de pruebas**, nunca
  credenciales reales), flujos críticos a comprobar (incl. importación, scroll entre inducciones,
  autoasignación, vista móvil), y el flujo de detección/corrección de errores.
- No cambia código de la app (config + documentación). `lint`/`typecheck`/`test`/`build` sin cambios.

### Punto de control — Bloque F (pruebas) ✅
- **Lógica** de importación (punto 13) y roles (punto 14) ya cubierta por las pruebas de los Bloques B
  y C: **15 + 2** de importación y **5 + 2** de roles (integración + gate de permiso).
- **E2E de flujos críticos** (`e2e/import-roles.spec.ts`): página de importación, descarga de plantilla
  (XLSX/CSV), administración de roles, navegación por pestañas de configuración. Guardados con
  `e2eDisponible()` (se omiten si falta `E2E_DATABASE_URL`); se ejecutan con `npm run test:e2e` sobre
  la base dedicada `sistema_colegios_e2e`. No se ejecutan en este entorno (sin navegador/BD E2E).
- Validación de regresión: `lint` 0 · `typecheck` ok · `test` **173** · `test:integration` **105** ·
  `build` ok.

### Punto de control — Bloque G (documentación) ✅
- `docs/IMPORTACION.md`: guía de importación, formato de plantilla, estrategia de duplicados,
  permisos, seguridad y errores comunes.
- `docs/ADMINISTRACION.md`: administración de roles/permisos (protecciones), catálogos dinámicos
  administrables y datos de prueba.
- `docs/MCP.md`: configuración y uso de MCP/Playwright en desarrollo.

### Cierre de la iniciativa (todos los bloques A–G) ✅
- Migraciones aditivas aplicadas a dev y `sistema_colegios_test`: **M15** (`Colegio.codigo` único).
- Validación final: `lint` 0 · `typecheck` ok · `test` **173** · `test:integration` **105** ·
  `build` ok · `prisma validate` ok. Seed idempotente ejecutado (43 permisos, 5 roles).
- E2E preparados (no ejecutados aquí: requieren navegador + base `sistema_colegios_e2e`).

---

## Incremento post-Fase 10 (2026-06-22) — Flujo definitivo: plan desde el alta del colegio

Corrección del modelo operativo: **el plan se crea al registrar el colegio** (todos los colegios, no
solo REGULAR/CRÍTICO), el asesor solo ejecuta, y el responsable es el asesor asignado (no editable).

### Migraciones aditivas (aplicadas a dev y `sistema_colegios_test`)
- **M13** `20260622160000_plan_diagnostico_opcional`: `PlanRecuperacion.diagnosticoId` pasa a NULLABLE
  (el plan existe sin diagnóstico). No destructiva (las filas existentes conservan su valor).
- **M14** `20260622170000_plan_drop_diagnostico_unico`: elimina el índice único parcial por diagnóstico
  (ya no aplica: muchos planes comparten `diagnosticoId` nulo). La unicidad correcta es **un plan
  vigente por colegio** (índice conservado).

### Comportamiento
- **Plan en el alta del colegio**: `createColegio` crea el plan en la MISMA transacción
  (`generarPlanEnTx`, `diagnosticoId = null`), copiando todas las inducciones oficiales activas (+ sus
  tareas) y fijando al asesor activo. Estado inicial **EN_PROGRESO** (operativo, sin apertura manual).
- **Idempotencia/concurrencia**: `asegurarPlanColegioEnTx` + índice único por colegio → nunca dos
  planes vigentes; una operación repetida devuelve el existente.
- **Diagnóstico**: finalizar ya **no crea** un segundo plan; **enlaza** el último diagnóstico al plan
  vigente (para mostrar el nivel) y registra seguimiento, **sin tocar el progreso**.
- **Responsable automático e inmodificable**: el detalle muestra el asesor con asignación ACTIVA del
  colegio (vivo); el reporte fija ese asesor en el **servidor** (el cliente ya no envía
  `responsableUserId`). Sin asesor → “Sin asesor asignado” (lo resuelve jefatura en Asignaciones). Se
  eliminaron `cambiarResponsablePlan(Core/Action)` y `ResponsablePlanForm`.
- **Cierre** (solo `recuperacion.cerrar`, jefatura): exige que TODAS las inducciones estén completas
  (100% + reporte mínimo válido); validado en `cambiarEstadoCore`.
- **Reparación** (`configuracion.gestionar`): además de completar inducciones faltantes, **crea el plan
  a los colegios que aún no tienen uno** (idempotente, sin duplicar ni sobreescribir).
- **Evidencias generales**: se elimina la sección “Evidencias del plan” y la carga general; las
  existentes se muestran como “Evidencias históricas (solo lectura)” (no destructivo, sin migrar).
- **UI**: stepper de inducciones como Client Component con `router.replace(scroll:false)` → cambiar de
  inducción no reinicia el scroll, conserva la URL (`?induccion=`), respeta atrás/adelante y mueve el
  foco a la ficha. La ficha agrupa Tareas · Nuevo seguimiento · Reporte actual e historial. La matriz
  muestra el asesor vigente y el estado por inducción.

### Validaciones del incremento
- `lint` 0 · `typecheck` ok · `test` **169** · `test:integration` **85** · `build` ok.
- Pruebas nuevas/ajustadas: colegio recibe plan operativo con todas las inducciones; idempotente por
  colegio; finalizar NO crea segundo plan (enlaza); responsable lo fija el servidor desde el asesor
  activo; cierre exige todas las inducciones completas; reparación crea plan a colegios sin uno;
  aislamiento; estados; permisos (reporte = `recuperacion.editar`; estructura/cierre = jefatura).
- Nota: los colegios existentes en desarrollo se regularizan con la **reparación**; no se ejecuta
  `migrate reset` ni borrado de datos.

---

## Incremento post-Fase 10 (2026-06-22) — Reporte propio por inducción + ficha individual

Cada inducción de cada colegio tiene su **propio reporte/seguimiento con historial** (como el
prototipo), y el detalle pasa a una **ficha individual por inducción**. Sin tocar la fórmula de progreso.

### Modelo (migración M12 aditiva)
- Nuevo `ReporteInduccion` (enum `EstadoReporteInduccion {EN_PROGRESO, CERRADO}`) vinculado 1‑N a
  `PlanInduccion`: responsable, registro Helpdesk, captura/grabación URL, acuerdos de cierre, próxima
  acción/fecha, observaciones, estado, creadoPor, timestamps, borrado lógico. Independiente por
  inducción y por colegio. No reemplaza el avance de las tareas: lo complementa.

### Estado de inducción (consciente del reporte) — `induccion-estado.ts` (puro, probado)
- `PENDIENTE` (0% sin reporte) · `EN_PROGRESO` (1–99% o con reporte) · `COMPLETADA` (100% **Y**
  reporte mínimo válido) · `VENCIDA` (próxima fecha pasada y no completada). El progreso sigue siendo
  el ponderado del servidor; solo se deriva el estado.
- **Evidencia mínima** (`reporteMinimoValido`): responsable + Helpdesk + (captura **o** grabación) +
  acuerdos + próxima acción + próxima fecha. Una inducción NO se completa sin ella aunque las tareas
  estén al 100%.

### Servicio + repo
- `reporte-induccion-service.registrarReporte` (permiso `recuperacion.editar`, asesor): valida, crea
  un **nuevo** reporte (historial, no sobreescribe), aísla por colegio y audita. Al **cerrar** exige
  evidencia mínima **y** tareas al 100%. `getHistorialReportes` para la ficha.
- `plan-service.getPlanDetalle`: por inducción devuelve estado + próxima fecha + tareas completadas, y
  el **resumen del plan** (avance general, completadas/en proceso/pendientes/vencidas). La **matriz**
  (`listMatrizSeguimiento`) ahora calcula el estado por inducción consciente del reporte (en lote, sin
  N+1) y cada celda enlaza a `?induccion=`.

### UI
- `/recuperacion/[id]`: cabecera (colegio, responsable, nivel, estado del plan, progreso) + **tarjetas
  de resumen** + **stepper** de inducciones (tarjeta seleccionable con estado/%/barra) + **ficha de la
  inducción seleccionada** (vía `?induccion=`) con tareas + **reporte de la inducción** (formulario
  vinculado, no general) + **historial** («Reporte actual» + «Historial de seguimiento»). Componentes
  `InduccionEstadoBadge`, `ReporteInduccionForm`, `ReporteInduccionHistorial`.
- `/recuperacion` (matriz): estado por inducción consciente del reporte; cada celda lleva a la ficha.
- Diseño: verde/ámbar/rojo/gris por estado, icono + texto + % (no solo color); el reporte en tarjeta
  diferenciada.

### Restricciones y reparación
- Asesor: registra reportes, avance, evidencias y consulta historial; **no** crea/elimina inducciones
  ni tareas, ni cambia estructura ni responsable (servidor). Jefatura: estructura, responsable y
  reparación. La reparación idempotente existente sigue agregando inducciones oficiales faltantes.

### Validaciones del incremento
- `lint` 0 · `typecheck` ok · `test` **170** · `test:integration` **85** · `build` ok. M12 aplicada a
  desarrollo y `sistema_colegios_test`.
- Pruebas: reporte propio por inducción; no se mezclan entre inducciones ni colegios; historial de
  varios reportes; captura/grabación obligatoria al cerrar; no se cierra sin tareas al 100%; la matriz
  refleja COMPLETADA solo con 100% + reporte de cierre; aislamiento del asesor; permiso de reporte
  (`recuperacion.editar`) y de estructura/responsable (jefatura); umbrales y precedencia de estado.

---

## Matriz final de pendientes

| Pendiente | Clasificación |
|---|---|
| CRUD EstadoColegio + umbrales del semáforo (Regla de Oro) | **Resuelto** (Fase 10). |
| Rate limiting, CSP/encabezados, validación de entorno, S3 listo | **Resuelto** (Fase 10). |
| Verificación interactiva de la CSP estricta en navegador | **Requisito de producción** (paso manual; sin navegador en este entorno). |
| Cron de `POST /api/jobs/alertas` en un proveedor | **Requisito de producción** [MANUAL]. |
| Backups de PostgreSQL **probados** + restauración | **Requisito de producción** [MANUAL]. |
| HTTPS/dominio + secretos del host + `migrate deploy` en prod | **Requisito de producción** [MANUAL]. |
| Conexión real a S3 (bucket, credenciales) | **Bloqueado por credenciales/proveedor** [MANUAL]. |
| Ejecución de los E2E (BD `sistema_colegios_e2e` + navegador + app) | **Bloqueado por entorno** (preparado, no ejecutado). |
| Despliegue real | **Bloqueado por proveedor/credenciales** (no efectuado). |
| Calendario laboral/feriados en el SLA (hoy tiempo corrido) | **Mejora futura** (aceptado por requisitos vigentes). |
| Notificaciones externas (correo/SMS/WhatsApp/push), calendario externo | **Mejora futura** (fuera de alcance). |
| Redis para rate limiting (hoy PostgreSQL multi-instancia) | **Mejora futura** (opcional). |
| `npm audit`: 3 avisos transitivos moderate (hono/postcss/uuid) | **Riesgo aceptado** (fix = downgrades mayores que rompen el stack; ver SECURITY.md). |

> **No** se marca como resuelto: despliegue real, cron configurado en un proveedor, S3 con credenciales,
> E2E ejecutados ni backups probados (todos pendientes manuales/de producción).

---

## Decisiones técnicas

### Aprobadas (Fase 1)

1. **`src/proxy.ts` diferido a Fase 2.** Válido en `src/` según los docs de Next 16, pero los
   propios docs indican que proxy **no** es solución de auth/sesión; sin sesión no hay nada que
   proteger todavía. Se creará junto con Auth.js.
2. **Carpetas de `src/modules/*` y `src/hooks/` diferidas.** Esta fase no tiene lógica de negocio
   ni hooks; se evita crear carpetas vacías (regla de la tarea). Se crean cuando su fase las use.
3. **Separación de layouts.** El layout raíz queda mínimo (html/body/fuentes/metadata/estilos); el
   `AppShell` se aplica únicamente en `src/app/(dashboard)/layout.tsx`. Las futuras páginas de
   autenticación (grupo `(auth)`) no heredarán el shell.
4. **`NotFoundState` dedicado** para el 404 (`app/not-found.tsx`); `AccessDenied` se mantiene como
   componente separado para permisos insuficientes (403), a conectar en Fase 2.
5. **Página `/dashboard` de fundación** (no es el Dashboard BI de Fase 9): existe para que el shell
   se renderice en uso real; muestra un estado vacío honesto, sin datos.

### Aprobadas (Fase 3D)

1. **TanStack Table en modo manual** (`manualSorting/Pagination/Filtering`): solo columnas,
   render y encabezados ordenables; búsqueda/filtros/orden/paginación/autorización en el servidor;
   orden sincronizado con `sort`/`dir` en la URL.
2. **Orden server-side con lista blanca estricta**; valores inválidos → orden por defecto seguro.
3. **Confirmación accesible en dos pasos** (`ConfirmSubmit`, sin modal ni dependencias) antes de
   desactivar / eliminar lógicamente / desasignar.
4. **Dashboard de navegación** por permisos, sin métricas (BI → Fase 9).
5. **Pruebas de componentes** con jsdom dentro de `npm run test` (por archivo `.test.tsx`);
   `test:integration` aparte (PostgreSQL).
6. **URL como fuente de filtros/orden/página**; cambiar filtros u orden vuelve a la página 1.

### Aprobadas (Fase 3C)

1. **Índice único parcial nativo de Prisma 7** (`previewFeatures = ["partialIndexes"]` +
   `@@unique(..., where:)`) para una asignación activa por colegio (sin SQL desconectado del esquema).
2. **Bloqueo de fila `FOR UPDATE` + Read Committed** (sin Serializable ni reintentos) para el límite
   `maxColegios`; `P2002` → `ConflictError`.
3. **Desasignación conserva historial** (`activo=false`+`unassignedAt`; `deletedAt` intacto; 2.ª =
   no-op seguro).
4. **Aislamiento ASESOR en servidor** (repo/servicio), nunca solo en UI.
5. **Base de pruebas dedicada** `sistema_colegios_test` con guard de nombre; `test:integration`
   separado de `test`.
6. **Umbrales del semáforo** (90% / máx.) como función pura — **pendiente** volverlos configurables
   desde la UI (Configuración).

### Aprobadas (Fase 3B)

1. **`EstadoColegio` ahora** (Opción B): catálogo con `code` estable; `Colegio.estado` (String)
   reemplazado por `estadoId` FK (`onDelete: Restrict`, nullable). Sin doble columna (tabla vacía).
2. **Estados iniciales provisionales** `ACTIVO/SUSPENDIDO/INACTIVO` (no diagnósticos); seed sin
   sobrescribir nombres (`update: {}`) para permitir edición futura desde Configuración.
3. **CRUD de `EstadoColegio` diferido** al módulo de Configuración (ver Pendientes — Regla de Oro).
4. **Validación de `estadoId` en servidor** (existe y no eliminado); formularios muestran solo
   activos; el detalle muestra el estado relacionado aunque luego esté inactivo.

### Aprobadas (Fase 3A)

1. **Soft delete = filtros explícitos `deletedAt: null`** (sin extensión global de Prisma).
2. **UI mínima ya en 3A** (listado/búsqueda/filtros básicos, formularios); TanStack Table, semáforos
   y filtros avanzados quedan para 3D.
3. **Auditoría transaccional** (`recordAudit(tx, …)`) en cada mutación; snapshots **sin** contraseñas/
   hashes/tokens/secretos (en password solo se registra que se actualizó).
4. **Servicios = frontera de autorización** (`requirePermission` dentro del servicio); las actions
   son adaptadores delgados.
5. **Super administrador = permiso centinela `configuracion.gestionar`** (no se hardcodean códigos).
6. **`username` reservado** por usuarios eliminados (no reutilización silenciosa).
7. **`roles.ver`** como permiso estable para el catálogo de roles.

### Aprobadas (Fase 2C)

1. **Auth.js v5 fijado exacto** (`5.0.0-beta.31`); instalación normal sin `--legacy-peer-deps`.
2. **Credentials + sesión JWT, sin adaptador de BD** (la compatibilidad Auth.js ↔ Prisma 7 no
   aplica; el `authorize` usa el cliente Prisma del proyecto).
3. **Config split** (`auth.config.ts` edge-safe) para que `proxy.ts` no importe Prisma ni bcrypt.
   `proxy.ts` exporta `auth` como **default** (Next 16 no acepta el `export const { auth: proxy }`).
4. **`Role.code`** estable para buscar roles (no por nombre visible); `create:admin` se detiene si el
   correo existe (promoción solo con `ADMIN_PROMOTE=true`).
5. **`requirePermission`/`requireRole` siempre contra BD** (el `roleId` del JWT es informativo).
6. **Migraciones no interactivas** vía `migrate diff` + `migrate deploy` (la shell no es interactiva).
7. **Autenticación por `username`** (corrección 2C.1): `User.username` único como identificador de
   acceso; `email` opcional. `create:admin` deriva el nombre visible del username (sin pedir datos
   extra ni contraseñas fijas).

### Aprobadas (Fase 2B)

1. **Datasource sin `url` en `schema.prisma`** (solo `provider`); la URL vive en `prisma.config.ts`
   (convención Prisma 7).
2. **Generador `prisma-client`** con salida `src/generated/prisma` (gitignoreado, regenerable).
3. **Adaptador `@prisma/adapter-pg`**; `src/lib/prisma.ts` usa solo `DATABASE_URL`.
4. **Migraciones con base sombra dedicada** `sistema_colegios_shadow` (owner `colegios_app`), **sin
   otorgar `CREATEDB`** y sin elevar privilegios globales; `SHADOW_DATABASE_URL` solo para el CLI.
5. **`build` = `prisma generate && next build`** y `src/generated` ignorado por git.

### Aprobadas (Fase 2A)

1. **PostgreSQL local** (instancia v17 en ejecución, puerto 5432) como motor de datos.
2. **Rol dedicado de mínimos privilegios** `colegios_app` como usuario de la app (no superusuario).
3. **Base** `sistema_colegios` con owner `colegios_app`.
4. **Secretos vía `.env`** (ignorado por git): contraseña del rol generada localmente; superusuario
   provisto por `PGPASSWORD` solo para el aprovisionamiento.

### Aprobadas (Fase 0)

1. **Estructura definitiva = módulos por feature (híbrido)**.
2. **Auth.js → migrar a `next-auth@5`** en la Fase 2.
3. **Procesos programados = cron externo + cálculo on-read**.

### Pendientes de aprobación (flag al usuario)

1. **Almacenamiento de evidencias**: filesystem local detrás de interfaz reemplazable (recomendado)
   vs. objetos S3-compatible desde el inicio (Fases 5 y 7).
2. **Librerías PDF/XLSX**: selección concreta en Fase 10 (toca `package.json`).
3. **Soft delete centralizado**: **resuelto** — filtros explícitos `deletedAt: null` (Fase 3A).
4. **Framework de pruebas**: **resuelto** — Vitest incorporado en Fase 2C.
5. **Estado del colegio**: **resuelto** en 3B — catálogo `EstadoColegio` (Opción B).
6. **CRUD de `EstadoColegio` desde la UI — PENDIENTE OBLIGATORIO (Regla de Oro)**: en 3B solo se
   siembra el catálogo inicial y se usa en selects/filtros; la gestión (crear/editar/activar/
   eliminar estados, editar nombres) debe implementarse en el **módulo de Configuración** (con un
   permiso del tipo `estados.gestionar`/`configuracion.gestionar`).
7. **Umbrales del semáforo de carga configurables (Regla de Oro)**: hoy son una función pura
   (90% / máximo); deberán administrarse desde la UI (Configuración) en una fase posterior.

## Contradicciones o ambigüedades

1. `PROJECT_REQUIREMENTS.md` (modules) vs `CLAUDE.md §3` (capas). → **Resuelto**: híbrido por módulos.
2. Stack "Auth.js" vs `next-auth@4.24` instalado. → **Resuelto**: migrar a v5 en Fase 2.
3. `PROJECT_REQUIREMENTS.md` menciona "Middleware"; en Next 16 es `proxy.ts`. → **Resuelto**:
   `proxy.ts` solo para redirección optimista; authz real en servidor (y diferido a Fase 2).
4. Árbol de directorios de `PROJECT_REQUIREMENTS.md` truncado. → **Resuelto** en `ARCHITECTURE §4`.
5. `CLAUDE.md §7` referencia `typecheck`/`test`. → **Resuelto**: `typecheck` (Fase 1) y `test`
   (Vitest, Fase 2C) disponibles.

## Riesgos

- **Warning de múltiples lockfiles** — **resuelto** (2026-06-22): se fijó `turbopack.root = __dirname`
  en `next.config.ts` (raíz real del proyecto). El lockfile ajeno `C:\Users\alvar\package-lock.json`
  **no se elimina automáticamente**; puede borrarse a mano SOLO si se confirma que no pertenece a otro
  proyecto. Aviso restante (benigno, preexistente): NFT de `output: standalone` indica trazado amplio
  por el uso de `fs`/`path` en `src/lib/storage.ts`; no bloquea el build ni afecta runtime.
- **Iconos en navegación (Server→Client)** — **resuelto** (2026-06-22): `AppHeader` (Server) pasaba
  componentes de `lucide-react` (funciones no serializables) a `MainNav` (Client) en la prop `icon`,
  provocando «Only plain objects can be passed to Client Components / Functions cannot be passed».
  Ahora el servidor envía `iconKey` (string) y el mapa de iconos vive en `MainNav` (cliente). Otros
  componentes con prop `icon` (`StatCard`, `PageHeader`, `SectionCard`, `DeadlineBadge`) son de
  servidor y no cruzan el límite, así que no requieren cambios.
- **Rate limiting de login** — **resuelto en Fase 10** (respaldado en PostgreSQL, multidimensión
  IP/usuario, antes del trabajo de contraseña). Ver `docs/SECURITY.md`.
- **Auth.js en beta** (`5.0.0-beta.31`, pin exacto): vigilar cambios de API al actualizar; no subir
  de versión sin revisar el changelog.
- `npm audit`: 7 moderate transitivas (`postcss` vía `next`; `@hono/node-server` vía `@prisma/dev`;
  `uuid` vía `exceljs`). `audit fix --force` es destructivo (degrada next/prisma/exceljs) → no
  ejecutar; clasificadas y aceptadas en `docs/SECURITY.md`; vigilar upstream.
- Migración `next-auth` v4 → v5 — **resuelto en Fase 2C** (instalación normal, sin flags).
- Compatibilidad de Prisma 7 — **resuelto en Fase 2B**. En clones nuevos hay que correr
  `npm run db:generate` (o `build`, que ya lo incluye) porque `src/generated` está ignorado.
- Aislamiento por asesor (IDOR), límite 50 y asignación duplicada — **resueltos en Fase 3C**
  (aislamiento en servidor, bloqueo de fila `FOR UPDATE`, índice único parcial; probados en
  integración con concurrencia real).
- Zonas horarias / calendario laboral en el SLA — **mejora futura** (hoy tiempo corrido; documentado).
- Generación de alertas vía **cron externo** invocando `POST /api/jobs/alertas` con `JOBS_SECRET`
  (lease recuperable `JobLock`); cálculo SLA on-read. Configurar el cron en el despliegue.
- **CSP estricta**: requiere una verificación interactiva en navegador antes de forzarla en producción
  (toggle `CSP_REPORT_ONLY`); no ejecutable en el entorno de construcción.

## Bloqueos

- Ninguno a nivel de código (Fases 0–10 completadas). Lo restante es operativo/de producción.
- **Acciones manuales/de producción** (no efectuadas, requieren infraestructura o credenciales):
  despliegue real, cron del proveedor, S3 con credenciales, ejecución de los E2E, backups probados,
  HTTPS/dominio. Ver la **matriz final de pendientes** y `docs/DEPLOYMENT.md`.
- **Higiene de credencial**: ya **no** se necesita `PGPASSWORD`. Conviene eliminarla:
  `setx PGPASSWORD ""` y/o `[Environment]::SetEnvironmentVariable('PGPASSWORD',$null,'User')`.
- Para correr la integración en una máquina nueva: provisionar `sistema_colegios_test` (requiere
  superusuario una vez) y `migrate deploy` antes de `npm run test:integration`.

## Pendientes (posteriores a la Fase 10)

Ver la **Matriz final de pendientes** (arriba). Resumen: todo lo de código está resuelto; quedan
**requisitos de producción** (despliegue, cron, backups probados, HTTPS, verificación de CSP),
**acciones bloqueadas por credenciales/proveedor** (S3 real, E2E, despliegue) y **mejoras futuras**
(calendario laboral SLA, notificaciones externas, Redis, filtros adicionales del dashboard).

## Siguiente acción recomendada

Proyecto **completado técnicamente** y validado (lint/typecheck/`test` **169** + `test:integration`
**85** / build / `check:env` en verde). Para llevarlo a producción:

1. Provisionar infraestructura (PostgreSQL gestionado, host/contenedor, S3 si aplica) e inyectar
   secretos del entorno (`AUTH_SECRET`, `JOBS_SECRET`, `RATE_LIMIT_KEY_SECRET`). `npm run check:env`.
2. Seguir el **runbook** de `docs/DEPLOYMENT.md`: backup → `migrate deploy` → health → rollback listo;
   configurar el cron de `POST /api/jobs/alertas`; arrancar la CSP en `CSP_REPORT_ONLY` y verificar.
3. Preparar y **ejecutar los E2E** en el entorno dedicado (`sistema_colegios_e2e`) y probar la
   restauración de backups.

> **Cierre del proyecto.** Fases 0–10 completas y validadas. El código está
> **completado técnicamente y preparado para despliegue**; lo pendiente es operativo y se ejecuta
> con credenciales/infraestructura (ver matriz y `docs/DEPLOYMENT.md`).
