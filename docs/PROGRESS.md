# Progreso del Proyecto

> Refleja el estado **real** del repositorio. Se actualiza al terminar cada fase.

## Estado general

- **Estado**: Planificación.
- **Fase actual**: Fase 0 — Análisis, arquitectura y decisiones técnicas.
- **Fecha**: 2026-06-21.

## Documentos revisados

- `CLAUDE.md` — instrucciones permanentes (stack, arquitectura, reglas, seguridad, fases).
- `AGENTS.md` — aviso: "This is NOT the Next.js you know"; consultar `node_modules/next/dist/docs/`.
- `docs/PROJECT_REQUIREMENTS.md` — requisitos funcionales y reglas de negocio (fuente de verdad).
- `package.json` — stack y dependencias instaladas.
- Documentación instalada de Next.js 16 en `node_modules/next/dist/docs/`.

## Estructura existente encontrada

Scaffold limpio de Next.js 16 (App Router). **Presente**:

- `src/app/` → `layout.tsx`, `page.tsx`, `globals.css`, `favicon.ico` (boilerplate de create-next-app).
- Configs: `next.config.ts`, `tsconfig.json` (alias `@/* → src/*`), `eslint.config.mjs` (flat,
  ESLint 9), `postcss.config.mjs` (Tailwind 4), `next-env.d.ts`, `.gitignore`.
- `public/` con SVGs por defecto.
- `node_modules/` instalado; `package-lock.json` (npm).
- `docs/` con los 4 documentos (`PROJECT_REQUIREMENTS.md` + los tres ahora redactados).

**Ausente** (se creará en fases posteriores):

- `prisma/` (sin `schema.prisma`, sin migraciones, sin `seed.ts`).
- `.env` / `.env.example`.
- Carpetas de capas: `lib/`, `components/`, `modules/`, `services/`, `repositories/`, `schemas/`,
  `actions/`, `hooks/`, `types/`.
- `proxy.ts`.

> Nota: el árbol de `PROJECT_REQUIREMENTS.md` aparece **truncado** (termina en `src/types/` sin
> cierre); la estructura definitiva se fija en `docs/ARCHITECTURE.md §4`.

## Stack y versiones detectadas

| Tecnología | Versión | Notas |
| --- | --- | --- |
| Next.js | 16.2.9 | App Router; Turbopack por defecto; `params`/`searchParams` son Promises; `middleware`→`proxy.ts`. |
| React / React DOM | 19.2.4 | — |
| TypeScript | ^5 | Next 16 requiere TS 5.1+. |
| Node.js | (entorno) | Next 16 requiere Node 20.9+ — **verificar en Fase 1**. |
| Prisma / @prisma/client | ^7.8.0 | Configurar `output` del generator; singleton de cliente. |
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

## Scripts disponibles vs. requeridos

- Disponibles en `package.json`: `dev`, `build`, `start`, `lint`.
- **Faltan** (referidos por `CLAUDE.md §7`): `typecheck` y `test`. Se añadirán (Fase 1 / cuando se
  instale el framework de pruebas) — implica modificar `package.json` (autorización requerida).

## Decisiones técnicas

### Aprobadas (Fase 0)

1. **Estructura definitiva = módulos por feature (híbrido)**. `src/modules/<feature>/` con
   `actions/services/repositories/schemas/types`; `app/`, `components/`, `lib/`, `hooks/`, `types/`
   compartidos. Reconcilia `PROJECT_REQUIREMENTS.md` (modules) y `CLAUDE.md §3` (capas).
2. **Auth.js → migrar a `next-auth@5`** en la Fase 2 (mejor ajuste a App Router/React 19/Next 16).
   El cambio de dependencia ocurre en Fase 2, no en Fase 0.
3. **Procesos programados = cron externo + cálculo on-read**. Estados de SLA derivados al consultar;
   alertas generadas por Route Handlers en `app/api/jobs/*` protegidos por secret, disparados por un
   cron externo, con escritura alerta + auditoría en transacción.

### Pendientes de aprobación (flag al usuario)

1. **Almacenamiento de evidencias**: filesystem local detrás de una interfaz reemplazable
   (recomendado para dev) vs. almacenamiento de objetos S3-compatible desde el inicio. Afecta a las
   Fases 5 y 7. Regla firme: no guardar binarios en PostgreSQL.
2. **Framework de pruebas**: se recomienda **Vitest** (+ Testing Library). Requiere instalación y
   script `test` (toca `package.json`).
3. **Librerías PDF/XLSX**: selección concreta en Fase 10 (toca `package.json`).
4. **Soft delete centralizado**: usar *Prisma Client Extension* para filtrar `deletedAt IS NULL` de
   forma global vs. filtro explícito en cada repository (decisión menor, a fijar en Fase 2).
5. **Verificar versión de Node** del entorno (≥ 20.9) y añadir scripts `typecheck`/`test` en Fase 1.

## Contradicciones o ambigüedades

1. `PROJECT_REQUIREMENTS.md` prescribe `src/modules/`, mientras `CLAUDE.md §3` describe capas
   (`actions/services/repositories/schemas`). → **Resuelto**: híbrido por módulos (decisión 1).
2. El stack se llama "Auth.js" pero el paquete instalado es `next-auth@4.24`. → **Resuelto**: plan
   de migrar a v5 en Fase 2 (decisión 2).
3. `PROJECT_REQUIREMENTS.md` menciona "Middleware de permisos"; en Next 16 `middleware.ts` se
   renombra a `proxy.ts`. → **Resuelto**: `proxy.ts` solo para redirección optimista; autorización
   real en servidor.
4. El árbol de directorios de `PROJECT_REQUIREMENTS.md` está **truncado/incompleto**. → **Resuelto**:
   estructura definitiva en `ARCHITECTURE.md §4`.
5. `CLAUDE.md §7` referencia `npm run typecheck` y `npm run test`, que **no existen** en
   `package.json`. → Pendiente: añadirlos en fases tempranas.

## Riesgos

- Migración `next-auth` v4 → v5 (API distinta; compatibilidad con Next 16 / React 19).
- Compatibilidad de Prisma 7 (ubicación del cliente generado, ESM).
- Fugas de aislamiento por asesor (IDOR) si algún repository omite el filtro de propiedad.
- Condiciones de carrera en el límite de 50 colegios (mitigar con transacción/constraint).
- Zonas horarias en el cálculo del SLA de 24h.
- Consultas costosas / N+1 en el Dashboard BI (mitigar con índices y agregaciones).
- Necesidad de `DATABASE_URL` y de un PostgreSQL accesible para la Fase 2.

## Bloqueos

- Ninguno para la Fase 0.
- Para la Fase 2 se requerirá: acceso a una base PostgreSQL (`DATABASE_URL`) y autorización para
  modificar `package.json` (migración a `next-auth@5`).

## Archivos creados / modificados (Fase 0)

- Modificados: `docs/ARCHITECTURE.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/PROGRESS.md` (eran
  stubs de un solo título).
- Creados: ninguno.
- Migraciones generadas: ninguna.
- Pruebas ejecutadas: ninguna (fase documental).
- Comandos ejecutados: ninguno de validación (fase documental).

## Siguiente acción recomendada

Solicitar aprobación de las **decisiones pendientes** (especialmente almacenamiento de evidencias y
framework de pruebas) y, una vez aprobadas, iniciar la **Fase 1 — Fundación y configuración
existente** (estructura de carpetas, `lib/` base, `.env.example`, `proxy.ts` y scripts de
validación), confirmando primero la autorización para añadir los scripts `typecheck`/`test` a
`package.json`.

> **Detener aquí.** No iniciar la Fase 1 sin aprobación.
