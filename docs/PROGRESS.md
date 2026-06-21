# Progreso del Proyecto

> Refleja el estado **real** del repositorio. Se actualiza al terminar cada fase.

## Estado general

- **Estado**: Fase 1 completada (en desarrollo).
- **Fase actual**: Fase 1 — Fundación y configuración existente (terminada).
- **Próxima fase**: Fase 2 — PostgreSQL, Prisma, Auth.js y RBAC (no iniciada).
- **Fecha**: 2026-06-21.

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

- `src/app/` → layout raíz, página pública `/`, `loading.tsx`, `error.tsx`, `not-found.tsx`,
  `globals.css`, `favicon.ico`, y el grupo `(dashboard)` (layout con shell + `/dashboard`).
- `src/lib/` → `errors.ts`, `logger.ts`, `pagination.ts`, `utils.ts`.
- `src/types/` → `index.ts` (tipos transversales).
- `src/components/` → `ui/` (estados) y `layout/` (shell).
- Configs sin cambios estructurales: `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`,
  `postcss.config.mjs`, `next-env.d.ts`, `.gitignore`.
- `.env.example` (nuevo, sin secretos).
- `node_modules/` instalado; `package-lock.json` (npm).

**Ausente / diferido** (se creará en su fase):

- `prisma/` (`schema.prisma`, migraciones, `seed.ts`), `prisma.config.ts`, `src/generated/prisma/`
  → Fase 2.
- `.env` real (solo existe la plantilla `.env.example`).
- `src/proxy.ts` → Fase 2 (ver decisiones).
- Carpetas de capas de negocio (`src/modules/*`) y `src/hooks/` → se crean cuando su fase las use.
- Auth.js, RBAC, CRUDs, diagnósticos, recuperación, tickets, alertas, reportes, storage.

## Stack y versiones detectadas

| Tecnología | Versión | Notas |
| --- | --- | --- |
| Next.js | 16.2.9 | App Router; Turbopack por defecto; `params`/`searchParams` son Promises; `middleware`→`proxy.ts`. |
| React / React DOM | 19.2.4 | — |
| TypeScript | ^5 | Next 16 requiere TS 5.1+. |
| Node.js | (entorno) | Next 16 requiere Node 20.9+. Build OK en este entorno. |
| Prisma / @prisma/client | ^7.8.0 | Pendiente de configurar (Fase 2). |
| next-auth | ^4.24.14 | El stack pide "Auth.js" (= v5). Decisión: migrar a v5 en Fase 2. |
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

**No instaladas** (necesarias en fases posteriores): framework de pruebas (p. ej. Vitest),
librerías de PDF y Excel (XLSX), y `next-auth@5` (migración).

## Scripts disponibles

- `dev`, `build`, `start`, `lint` y **`typecheck`** (`tsc --noEmit`, añadido en Fase 1).
- **Falta** `test` — se añadirá cuando se instale el framework de pruebas.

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

### Aprobadas (Fase 0)

1. **Estructura definitiva = módulos por feature (híbrido)**.
2. **Auth.js → migrar a `next-auth@5`** en la Fase 2.
3. **Procesos programados = cron externo + cálculo on-read**.

### Pendientes de aprobación (flag al usuario)

1. **Almacenamiento de evidencias**: filesystem local detrás de interfaz reemplazable (recomendado)
   vs. objetos S3-compatible desde el inicio (Fases 5 y 7).
2. **Framework de pruebas**: se recomienda **Vitest** (+ Testing Library); requiere instalación y
   script `test` (toca `package.json`).
3. **Librerías PDF/XLSX**: selección concreta en Fase 10 (toca `package.json`).
4. **Soft delete centralizado**: *Prisma Client Extension* global vs. filtro explícito por
   repository (a fijar en Fase 2).

## Contradicciones o ambigüedades

1. `PROJECT_REQUIREMENTS.md` (modules) vs `CLAUDE.md §3` (capas). → **Resuelto**: híbrido por módulos.
2. Stack "Auth.js" vs `next-auth@4.24` instalado. → **Resuelto**: migrar a v5 en Fase 2.
3. `PROJECT_REQUIREMENTS.md` menciona "Middleware"; en Next 16 es `proxy.ts`. → **Resuelto**:
   `proxy.ts` solo para redirección optimista; authz real en servidor (y diferido a Fase 2).
4. Árbol de directorios de `PROJECT_REQUIREMENTS.md` truncado. → **Resuelto** en `ARCHITECTURE §4`.
5. `CLAUDE.md §7` referencia `typecheck`/`test`. → `typecheck` **añadido**; `test` pendiente de
   framework.

## Riesgos

- **Warning de múltiples lockfiles**: el build detectó `C:\Users\alvar\package-lock.json` (fuera del
  proyecto) e infirió un workspace root distinto. No bloquea el build. Mitigación sugerida (requiere
  autorización, fuera del alcance de Fase 1): definir `turbopack.root` en `next.config.ts` o
  eliminar el lockfile ajeno. No se modificó nada por ahora.
- Migración `next-auth` v4 → v5 (API distinta; compatibilidad con Next 16 / React 19) — Fase 2.
- Compatibilidad de Prisma 7 (ubicación del cliente generado, ESM) — Fase 2.
- Fugas de aislamiento por asesor (IDOR) — desde Fase 3.
- Condiciones de carrera en el límite de 50 colegios — Fase 3.
- Zonas horarias en el cálculo del SLA de 24h — Fase 7.
- Consultas costosas / N+1 en el Dashboard BI — Fase 9.

## Bloqueos

- Ninguno para la Fase 1 (completada).
- Para la Fase 2 se requerirá: acceso a una base PostgreSQL (`DATABASE_URL`) y autorización para
  modificar `package.json` (migración a `next-auth@5`).

## Siguiente acción recomendada

Solicitar aprobación de las **decisiones pendientes** (framework de pruebas y almacenamiento de
evidencias) y los **prerrequisitos de Fase 2** (cadena `DATABASE_URL` para PostgreSQL y autorización
para migrar a `next-auth@5`). Una vez resueltos, iniciar la **Fase 2 — PostgreSQL, Prisma, Auth.js y
RBAC**.

> **Detener aquí.** No iniciar la Fase 2 sin aprobación.
