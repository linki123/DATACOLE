# Seguridad y endurecimiento (Fase 10)

Resumen de los controles de seguridad. No cambia ninguna regla de negocio validada.

## Autenticación y autorización

- Auth.js (v5) con estrategia JWT; cookies `httpOnly` / `secure` / `sameSite`.
- La autorización REAL se resuelve **siempre en servidor** contra la BD (`src/lib/permissions.ts`,
  `requirePermission`). El `roleId` del token es solo informativo. Ocultar botones no autoriza.
- Sesión revalidada contra la BD: un usuario desactivado o eliminado deja de autenticar
  (`verifyCredentials` y la resolución de permisos por request).
- Aislamiento por asesor en cada consulta sensible (un asesor solo ve sus colegios asignados); los
  filtros del dashboard/reportes **nunca amplían** el alcance.
- El `proxy.ts` solo hace una redirección optimista en `/dashboard`; no es la frontera de seguridad.

## Rate limiting (respaldado en PostgreSQL, multi-instancia)

- Incremento atómico vía `INSERT … ON CONFLICT DO UPDATE` (tabla `RateLimit`), seguro entre varias
  instancias. La clave se anonimiza con **HMAC** (`RATE_LIMIT_KEY_SECRET`): nunca se almacena IP,
  usuario ni contraseña en claro.
- Se aplica a: **login** (antes del trabajo costoso de contraseña; combina límites por IP, por usuario
  normalizado y por IP+usuario), **cambio/restablecimiento de contraseña**, **generación de reportes**,
  **subida y descarga de archivos** y el **endpoint de jobs** (además del `JOBS_SECRET`).
- Las respuestas de login son genéricas (no revelan si el usuario existe). Los Route Handlers añaden
  `Retry-After` en las respuestas 429.
- IP centralizada (`src/lib/request-ip.ts`): por defecto NO se confía en `x-forwarded-for`; solo se lee
  si `TRUST_PROXY_HEADERS=true` (detrás de un proxy de confianza que lo fije). Documenta qué proxy lo
  establece antes de activarlo.
- Política ante fallo del limiter: degrada **abierto** (disponible) y registra `error` para alertar —
  el control primario (credenciales/`JOBS_SECRET`) sigue exigiendo la BD. Nunca se ignora en silencio.
- Limpieza de filas expiradas: oportunista (al abrir ventana nueva, probabilística) + índice por
  `expiresAt`. Evita el crecimiento ilimitado de la tabla.

## Encabezados de seguridad y CSP

- Encabezados estáticos en `next.config.ts` (`headers()`): `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` restrictiva,
  `X-Frame-Options: DENY` y `Strict-Transport-Security` **solo en producción**.
- **CSP con nonce** generada por request en `src/proxy.ts` (receta oficial de Next.js 16):
  - `script-src 'self' 'nonce-…' 'strict-dynamic'`; en producción **sin** `'unsafe-inline'` ni
    `'unsafe-eval'`. `'unsafe-eval'` se añade **solo en desarrollo** (lo requiere el HMR de React).
  - `frame-ancestors 'none'`, `base-uri 'self'`, `object-src 'none'`, `form-action 'self'`,
    `upgrade-insecure-requests` (prod).
  - **Excepción documentada**: `style-src 'self' 'unsafe-inline'`. Tailwind y Recharts generan estilos
    en línea (atributos `style` en SVG), y los atributos `style` no admiten nonce en CSP. No afecta a
    `script-src`, que permanece estricto.
- La CSP con nonce exige renderizado dinámico: `app/layout.tsx` fija `dynamic = "force-dynamic"`.
- **Rollout seguro**: arrancar con `CSP_REPORT_ONLY=true` (modo observación), verificar en el navegador
  (login, navegación, gráficos, formularios, descargas, páginas dinámicas) y luego aplicar en forzado.
  > Verificación interactiva en navegador pendiente de ejecutarse en un entorno con navegador (no
  > disponible en el entorno de construcción). Es un paso manual previo a producción.

## Validación de entrada/salida, archivos y registros

- Validación con **Zod** en acciones, servicios y Route Handlers.
- **Variables de entorno**: validación **segmentada y perezosa** (`src/lib/env.ts`); no se valida al
  importar (no rompe build/test/dev). Las de S3 solo se exigen con `STORAGE_PROVIDER=s3`; `JOBS_SECRET`
  en producción o si el endpoint está habilitado. `check:env` reporta nombres faltantes, nunca valores.
- **Archivos**: claves de almacenamiento aleatorias; descarga por **ruta protegida** (la app autoriza y
  transmite el objeto; no se exponen bucket, storageKey ni URLs públicas). Nombres de archivo seguros
  (`[A-Za-z0-9._-]`), `Content-Disposition` saneado, sin saltos de línea en encabezados.
- **Excel anti-fórmulas**: toda celda de texto cuyo primer carácter significativo sea `= + - @` (o un
  control inicial `\t`/`\r`), considerando espacios iniciales, se neutraliza con un apóstrofo. exceljs
  escribe cadenas como texto (nunca como fórmula).
- **Logs** (`src/lib/logger.ts`): redactan contraseñas, tokens, secretos, cookies y claves de API. No se
  registran URLs firmadas ni storage keys completas.
- **SQL parametrizado**: las consultas crudas usan `Prisma.sql`/`Prisma.join` (sin concatenación).
- **Acceso horizontal por ID**: verificación de propiedad/acceso antes de leer o mutar recursos.

## Auditoría de dependencias

`npm audit` (sin `--force`). Hallazgos al cierre de la Fase 10 (7 moderate, todos **transitivos**):

| Paquete | Vía | Severidad | Clasificación |
|---|---|---|---|
| `@hono/node-server` | `@prisma/dev` → `prisma` | moderate | **Solo desarrollo** (servidor dev de Prisma). Fix = `prisma@6` (breaking). Riesgo aceptado. |
| `postcss` | `next` | moderate | **Solo build/herramienta**. Fix = `next@9` (breaking). Riesgo aceptado. |
| `uuid` | `exceljs` | moderate | Runtime, pero el path vulnerable (bounds de `buf`) no lo ejercita exceljs. Fix = `exceljs@3` (breaking). Riesgo aceptado, monitoreado. |

No se aplican downgrades mayores (romperían el stack obligatorio: Prisma 7 / Next 16). Se vigila el
upstream para parches compatibles.
