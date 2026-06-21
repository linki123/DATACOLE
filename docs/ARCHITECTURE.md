# Arquitectura del Sistema

> Sistema Integral de Gestión y Recuperación de Colegios
> Documento de decisiones técnicas aprobadas (Fase 0).
> Prioridad documental: este archivo solo se subordina a `docs/PROJECT_REQUIREMENTS.md`.
> Última actualización: 2026-06-21.

## Índice

1. Visión técnica general
2. Arquitectura por capas
3. Responsabilidades de cada capa
4. Estructura definitiva de directorios
5. Módulos funcionales
6. Entidades principales y sus relaciones
7. Estrategia de PostgreSQL y Prisma
8. Autenticación con Auth.js
9. RBAC persistido en base de datos
10. Autorización en servidor
11. Aislamiento de colegios por asesor
12. Regla máxima de 50 colegios por asesor
13. Diagnósticos paramétricos e históricos inmutables
14. Planes de recuperación
15. Contactos, reuniones y acuerdos
16. Tickets y SLA de 24 horas
17. Alertas y procesos programados
18. Auditoría transaccional
19. Almacenamiento de evidencias
20. Reportes PDF y Excel
21. Manejo de errores
22. Logging
23. Seguridad
24. Pruebas
25. Despliegue
26. Anexo: notas de versión (Next.js 16 / Prisma 7)

---

## 1. Visión técnica general

Plataforma interna corporativa de **misión crítica** orientada a *Churn Prevention* y excelencia
operativa. Unifica cuatro productos en uno:

- **CRM operativo** (colegios, contactos, interacciones).
- **Sistema de recuperación** (diagnósticos + planes de recuperación).
- **Mesa de acuerdos / ticketera** (reuniones → acuerdos → tickets con SLA).
- **Dashboard BI** (control de mandos gerencial).

Objetivo rector: que un rol gerencial responda en menos de 3 minutos qué colegios están críticos,
quién los atiende, qué acuerdos están pendientes y qué tickets vencieron hoy.

**Stack obligatorio** (no se reemplaza sin autorización): Node.js, Next.js 16 (App Router), React
19, TypeScript, PostgreSQL, Prisma ORM, Auth.js, Zod, Tailwind CSS, Recharts, TanStack Table,
bcrypt.

Principios: seguridad primero (RBAC en servidor), consistencia de datos (transacciones), Clean
Code & SOLID, mantenibilidad, UX corporativa, automatización de alertas y reportería analítica.

---

## 2. Arquitectura por capas

Flujo **obligatorio** y unidireccional. Ninguna capa salta a otra inferior que no sea su vecina
inmediata:

```text
Page / Component
        ↓
Server Action  /  Route Handler
        ↓
Service  (reglas de negocio)
        ↓
Repository  (acceso a datos)
        ↓
Prisma Client
        ↓
PostgreSQL
```

Reglas duras:

- **Prohibido** importar Prisma o `@prisma/client` desde `app/` (pages, layouts) o `components/`.
- Las reglas de negocio viven en **services**, nunca en componentes ni en Route Handlers.
- Las Actions y Route Handlers son **adaptadores delgados**: validan entrada (Zod), resuelven la
  sesión, delegan al service y mapean el resultado/errores a la UI o a la respuesta HTTP.
- Los repositories son los **únicos** que tocan Prisma. Devuelven datos de dominio, no expanden
  Prisma hacia arriba.
- Validación con Zod tanto de **entrada** como de **salida** en los límites del sistema.

---

## 3. Responsabilidades de cada capa

| Capa | Carpeta | Responsabilidad | No debe |
| --- | --- | --- | --- |
| Rutas/UI | `src/app/` | Páginas, layouts, loading/error/not-found, Route Handlers, composición de pantallas. | Consultar Prisma; contener reglas de negocio. |
| Componentes | `src/components/` | Componentes visuales reutilizables (ui, dashboard, charts, tablas). | Decidir autorización; acceder a datos. |
| Actions | `src/modules/<feature>/actions/` | Entradas `'use server'` desde la UI: validan (Zod), obtienen sesión, delegan al service. | Ejecutar SQL/Prisma; contener cálculos de negocio. |
| Services | `src/modules/<feature>/services/` | Reglas de negocio, autorización fina, orquestación de casos de uso, transacciones, auditoría. | Conocer detalles de framework/HTTP; render. |
| Repositories | `src/modules/<feature>/repositories/` | Acceso a datos vía Prisma, filtros de aislamiento, paginación, índices, soft delete. | Contener reglas de negocio. |
| Schemas | `src/modules/<feature>/schemas/` | Validaciones Zod (input/output) y tipos derivados. | Acceder a datos. |
| Tipos feature | `src/modules/<feature>/types/` | Tipos del dominio de la feature. | — |
| Infraestructura | `src/lib/` | `prisma`, `auth`, `permissions`, `storage`, `logger`, `errors`, `utils`, `pagination`. | Reglas de negocio específicas de una feature. |
| Tipos compartidos | `src/types/` | Tipos transversales (sesión, paginación, resultados de Action). | — |
| Datos | `prisma/` | `schema.prisma`, migraciones, `seed.ts`. | — |

Convención de "Server Action result": las Actions devuelven un tipo discriminado
`{ ok: true, data } | { ok: false, error }` para que la UI maneje éxito/permiso/validación/errores
de forma uniforme. Los errores de dominio nunca filtran detalles internos al cliente (ver §21).

---

## 4. Estructura definitiva de directorios

Decisión Fase 0 (aprobada): **módulos por feature (híbrido)**. Reconcilia el `src/modules/` de
`PROJECT_REQUIREMENTS.md` con las capas nombradas en `CLAUDE.md §3`: cada módulo agrupa sus propias
capas (`actions`, `services`, `repositories`, `schemas`, `types`); lo compartido vive arriba.

```text
sistema-gestion-colegios/
├── prisma/
│   ├── schema.prisma
│   ├── seed.ts
│   └── migrations/
├── prisma.config.ts
├── src/
│   ├── proxy.ts                     # Next.js 16: reemplaza middleware.ts
│   ├── generated/
│   │   └── prisma/                  # cliente generado por Prisma
│   ├── app/
│   │   ├── (auth)/
│   │   │   └── login/
│   │   │       └── page.tsx
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx
│   │   │   ├── dashboard/
│   │   │   ├── colegios/            # incluye Ficha 360°
│   │   │   ├── asesores/
│   │   │   ├── usuarios/
│   │   │   ├── diagnosticos/
│   │   │   ├── recuperacion/
│   │   │   ├── contactos/
│   │   │   ├── reuniones/
│   │   │   ├── tickets/
│   │   │   ├── alertas/
│   │   │   ├── reportes/
│   │   │   └── configuracion/
│   │   └── api/
│   │       ├── auth/
│   │       │   └── [...nextauth]/
│   │       │       └── route.ts
│   │       ├── jobs/                # procesos programados protegidos
│   │       └── reportes/            # descargas PDF/XLSX
│   ├── components/
│   │   ├── ui/
│   │   ├── layout/
│   │   ├── dashboard/
│   │   ├── colegios/
│   │   ├── diagnosticos/
│   │   ├── tickets/
│   │   ├── forms/
│   │   ├── tables/
│   │   └── charts/
│   ├── modules/
│   │   ├── rbac/
│   │   ├── usuarios/
│   │   ├── colegios/
│   │   ├── asesores/
│   │   ├── diagnosticos/
│   │   ├── recuperacion/
│   │   ├── contactos/
│   │   ├── reuniones/
│   │   ├── tickets/
│   │   ├── alertas/
│   │   ├── auditoria/
│   │   ├── reportes/
│   │   └── configuracion/
│   │
│   │   # Cada módulo contiene, según necesidad:
│   │   # actions/
│   │   # services/
│   │   # repositories/
│   │   # schemas/
│   │   # types/
│   │
│   │   # Ejemplo:
│   │   # colegios/
│   │   # ├── actions/
│   │   # ├── services/
│   │   # ├── repositories/
│   │   # ├── schemas/
│   │   # └── types/
│   ├── lib/
│   │   ├── prisma.ts               # PrismaClient con adaptador PostgreSQL
│   │   ├── auth.ts
│   │   ├── permissions.ts
│   │   ├── storage.ts
│   │   ├── logger.ts
│   │   ├── errors.ts
│   │   ├── pagination.ts
│   │   └── utils.ts
│   ├── hooks/
│   └── types/
├── docs/
│   ├── PROJECT_REQUIREMENTS.md
│   ├── ARCHITECTURE.md
│   ├── IMPLEMENTATION_PLAN.md
│   └── PROGRESS.md
├── CLAUDE.md
├── AGENTS.md
├── .env.example
├── package.json
├── next.config.ts
├── tsconfig.json
└── README.md
```


Regla de límite: no crear archivos gigantes ni módulos monolíticos; funciones pequeñas, tipadas y
con una sola responsabilidad.

---

## 5. Módulos funcionales

| Módulo | Casos de uso principales | Reglas clave |
| --- | --- | --- |
| `rbac` | Catálogo de roles y permisos; asignación de permisos a roles; verificación. | Persistido en BD; verificado en servidor. |
| `usuarios` | CRUD de usuarios, cambio de rol, activación/desactivación. | Hash bcrypt; soft delete; auditoría. |
| `colegios` | CRUD; Ficha 360° (diagnóstico, recuperación, contactos, reuniones, tickets, evidencias, historial). | Soft delete; aislamiento por asesor. |
| `asesores` | Perfil de asesor; asignación/reasignación de colegios; semáforo de carga. | Máx. 50 colegios; reasignación masiva (super admin). |
| `diagnosticos` | Motor de evaluación paramétrico; cálculo de puntaje/%/estado; histórico. | Parametría configurable; snapshot inmutable. |
| `recuperacion` | Planes de recuperación; inducciones, tareas, evidencias; progreso ponderado. | Trigger en Crítico/Regular. |
| `contactos` | Directorio institucional; registro de interacciones. | Estructura de campos obligatoria. |
| `reuniones` | Línea de tiempo de minutas; acuerdos comprometidos. | Acuerdo → genera ticket. |
| `tickets` | Ticketera de acuerdos; ciclo de vida del SLA; cierre con evidencia. | SLA 24h; cierre exige evidencia. |
| `alertas` | Generación y consulta de alertas internas. | Disparadas por cron externo + on-read. |
| `auditoria` | Registro inmutable de mutaciones core. | Escritura atómica en transacción. |
| `reportes` | Generación PDF/XLSX de vistas consolidadas. | Cuatro reportes obligatorios. |
| `configuracion` | CRUD de parametría (módulos, criterios, notas/escalas, estados, inducciones, tareas, recomendaciones, alertas). | Regla de Oro: todo configurable desde la UI. |

---

## 6. Entidades principales y sus relaciones

> Descripción conceptual para la Fase 0. El `schema.prisma` real se crea en la Fase 2. Toda entidad
> de negocio principal incluye `createdAt`, `updatedAt` y `deletedAt` (soft delete).

**Identidad y acceso (RBAC):**

- `User` — `username` (identificador de acceso, único), `email` opcional, credenciales (hash
  bcrypt), nombre visible, `activo`. Relación N:1 con `Role`.
- `Role` — p. ej. Jefe de Sistemas/Soporte/Administrativo (super admin), Comercial, Asesor.
- `Permission` — permiso atómico (acción sobre recurso).
- `RolePermission` — tabla puente N:M `Role`↔`Permission`.
- `AsesorProfile` — extiende a un `User` con rol Asesor; agrega la relación de asignaciones.

**Negocio core:**

- `Colegio` — nombre, URL de instancia, estado actual, asesor asignado, contacto principal,
  teléfono, correo, ubicación (ciudad/distrito), observaciones, fecha de alta, flag activo.
- `AsignacionColegio` — puente `AsesorProfile`↔`Colegio` (soporta aislamiento y la regla de 50;
  conserva el histórico de asignaciones sin cascada destructiva).
- `EstadoColegio` — catálogo configurable de estados.

**Diagnóstico paramétrico (config + histórico):**

- `Modulo` — p. ej. Finanzas, Calificaciones, Asistencia, Aula Virtual, Notificaciones, Web.
- `Criterio` — criterios de evaluación por módulo.
- `Nota` / `EscalaNota` — valores y pesos parametrizables (AD=4, A=3, B=2, C=0).
- `RangoSalud` — rangos ajustables (90-100 Excelente, 75-89 Bueno, 50-74 Regular, 0-49 Crítico).
- `Diagnostico` — cabecera (colegio, asesor, fecha, puntaje absoluto, % adopción, nivel, estado).
- `DiagnosticoDetalle` — filas por módulo/criterio con la nota seleccionada. **Snapshot inmutable**
  al completarse (incluye copia de pesos/rangos usados para no depender de cambios futuros).

**Recuperación:**

- `PlanRecuperacion` — asesor responsable, fecha inicio, fecha objetivo, progreso ponderado (%).
- `Induccion`, `TareaPlan`, `EvidenciaPlan` — submódulos del plan (parametrizables donde aplique).

**Interacción:**

- `Contacto` — directorio institucional del colegio.
- `Interaccion`/`Reunion` — colegio, fecha, persona contactada, cargo, medio (WhatsApp, Llamada,
  Correo, Videollamada, Presencial), resultado, próxima acción y responsable.
- `Acuerdo` — compromiso derivado de una reunión; dispara un `Ticket`.

**Ticketera:**

- `Ticket` — origen (acuerdo), `fechaCreacion`, `fechaLimite` (= creación + 24h), estado derivado,
  responsable. El cierre exige usuario, fecha/hora, comentario y evidencia.
- `EvidenciaCierre` — URL/archivo de evidencia vinculado al cierre (vía storage, no binario en BD).

**Transversal:**

- `Alerta` — tipo, severidad, entidad relacionada, estado (activa/atendida), timestamp.
- `AuditLog` — usuario, acción (`INSERT`/`UPDATE`/`DELETE`/`SOFT_DELETE`), entidad, snapshot anterior
  (JSON), snapshot nuevo (JSON), fecha/hora del servidor. **Inmutable.**

Notas de integridad: relaciones explícitas; sin eliminación en cascada sobre información histórica
(diagnósticos, auditoría, asignaciones); restricciones únicas donde corresponda (p. ej. nombre de
permiso, asignación colegio activa única).

---

## 7. Estrategia de PostgreSQL y Prisma

- **Cliente único**: `src/lib/prisma.ts` exporta un singleton de `PrismaClient` (evita múltiples
  conexiones en dev por HMR). Prisma 7: definir `output` del generator y respetar sus convenciones
  (ver §26).
- **Convenciones**: nombres claros y consistentes; `createdAt`/`updatedAt` en todas las entidades;
  `deletedAt` en entidades con soft delete.
- **Índices**: en columnas de filtro/búsqueda frecuentes (estado de colegio, asesor, fechas de
  ticket, fechas de diagnóstico, claves foráneas) para evitar escaneos.
- **Restricciones únicas** donde corresponda.
- **Soft delete global**: los repositories filtran `deletedAt IS NULL` por defecto; el borrado
  marca `deletedAt`. Se evalúa centralizar el filtro mediante un *Prisma Client Extension*
  (decisión técnica menor a confirmar en Fase 2; alternativa: filtro explícito en cada repository).
- **Transacciones**: toda operación compuesta (mutación + auditoría, asignaciones, cierre de
  ticket) se ejecuta en `prisma.$transaction`.
- **Paginación del lado del servidor** para todos los listados grandes (cursor/offset según caso),
  con helpers en `lib/pagination.ts`.
- **Evitar N+1**: usar `include`/`select` y consultas agregadas.
- **Histórico**: diagnósticos y auditoría se tratan como información histórica; no se borran ni se
  eliminan en cascada.
- **Seeds idempotentes** (`upsert`); sin credenciales reales versionadas.

---

## 8. Autenticación con Auth.js

- **Decisión Fase 0**: el stack nombra "Auth.js"; el paquete instalado es `next-auth@4.24`. Se
  documenta el **plan de migrar a Auth.js v5 (`next-auth@5`)** en la Fase 2, mejor adaptado a App
  Router/React 19/Next 16. El cambio de dependencia se realiza en Fase 2 (no en Fase 0).
- **Configuración** centralizada en `src/lib/auth.ts`: provider de **Credentials** con
  identificador de acceso **`username`** (normalizado `trim().toLowerCase()`; `email` opcional),
  validación con bcrypt contra `User`, estrategia de sesión segura (JWT con cookies `httpOnly`,
  `secure`, `sameSite=lax`), y exposición del helper de sesión (`auth()` en v5).
- **Handler** en `src/app/api/auth/[...nextauth]/route.ts`.
- La sesión transporta `userId` y `roleId`; los permisos efectivos se resuelven en servidor contra
  la BD (no se confía en el cliente).
- `proxy.ts` realiza únicamente redirección optimista (sin sesión → `/login`); la autorización real
  se verifica en cada service/Action (defensa en profundidad).

---

## 9. RBAC persistido en base de datos

- Flujo de autorización: **Usuario → Rol → Permisos**, persistido en PostgreSQL.
- Catálogo de roles y permisos **administrable desde la UI** (módulo `rbac` + `configuracion`); no
  se hardcodea.
- Roles base de referencia (configurables): Super Administradores (Jefe de Sistemas, Jefe de
  Soporte, Jefe Administrativo), Comercial, Asesor — con los alcances descritos en
  `PROJECT_REQUIREMENTS.md`.
- Los permisos se verifican **en cada transacción** sensible, en el servidor.

---

## 10. Autorización en servidor

- `src/lib/permissions.ts` provee utilidades reutilizables:
  - `assertPermission(session, permiso)` — lanza error de dominio si falta el permiso.
  - `assertCanAccessColegio(session, colegioId)` — valida propiedad/asignación antes de leer o
    mutar (protección contra acceso horizontal).
- Regla: **ocultar botones en la UI no reemplaza la autorización**; toda Action/Route Handler/
  Service vuelve a verificar autenticación + autorización + propiedad del recurso.
- Nunca se confía en IDs o flags enviados por el frontend para decidir permisos.

---

## 11. Aislamiento de colegios por asesor

- Un asesor **solo** ve y gestiona los colegios explícitamente asignados; no ve el desempeño ni los
  colegios de otros asesores.
- Implementación: los repositories de `colegios` filtran por las asignaciones del asesor de la
  sesión cuando el rol es Asesor; los super admin y Comercial (según permiso) ven el listado global.
- Toda lectura/mutación por ID pasa por `assertCanAccessColegio` (evita IDOR / acceso horizontal).

---

## 12. Regla máxima de 50 colegios por asesor

- Capacidad máxima: **50 colegios por asesor** (límite estricto).
- La validación vive en el **service de asignación** (`asesores`): antes de asignar cuenta las
  asignaciones activas; si la operación superaría 50, **bloquea la transacción** y lanza una
  excepción controlada (`LimiteAsesorError`) con mensaje seguro.
- La UI muestra un **semáforo de saturación** (p. ej. `Kevin 45/50 [Normal]`,
  `Brandon 50/50 [Capacidad Llena] ⚠️`); el dato de carga lo provee el service, no el cliente.

---

## 13. Diagnósticos paramétricos e históricos inmutables

- Motor de evaluación **100% dinámico y configurable** desde el CRUD de `configuracion`: módulos,
  criterios, notas/pesos y rangos no se hardcodean.
- Valores iniciales de referencia (parametrizables): notas AD=4, A=3, B=2, C=0; rangos 90-100
  Excelente, 75-89 Bueno, 50-74 Regular, 0-49 Crítico.
- Cálculo (en `diagnosticos/services`): puntaje absoluto obtenido, **porcentaje de adopción
  tecnológica**, y nivel/estado de salud institucional según los rangos vigentes.
- **Histórico inmutable**: al completarse, el diagnóstico se *congela* — se guarda un snapshot que
  incluye las notas, pesos y rangos usados en ese momento, de modo que cambios posteriores de
  parametría no alteren diagnósticos pasados. Los diagnósticos completados no se editan ni se
  borran.

---

## 14. Planes de recuperación

- **Trigger**: cuando un colegio cae en estado "Crítico" o "Regular" tras un diagnóstico, el sistema
  exige o automatiza la apertura de un Plan de Recuperación.
- Contenido: asesor responsable, fecha de inicio, fecha objetivo, **progreso ponderado de avance
  (%)**, y submódulos de inducciones, tareas y evidencias requeridas para mitigar el churn.
- El progreso se recalcula al actualizar tareas/inducciones (lógica en `recuperacion/services`).

---

## 15. Contactos, reuniones y acuerdos

- Cada interacción se registra de forma estructurada: colegio, fecha, persona contactada, cargo,
  medio (WhatsApp, Llamada, Correo, Videollamada, Reunión presencial), resultado detallado y
  próxima acción comprometida con su responsable.
- Las reuniones forman una **línea de tiempo de minutas** en la Ficha 360°.
- Un **acuerdo** asentado en una reunión puede transformarse en un **ticket** operativo (ver §16).

---

## 16. Tickets y SLA de 24 horas

- Cada minuta puede disparar compromisos que se vuelven tickets.
- **Automatización del SLA**: `fechaLimite = fechaCreacion + 24h` (calculada en el backend).
- **Estados derivados on-read** (decisión Fase 0): se calculan en el service al consultar, a partir
  de las horas transcurridas desde la creación y del cierre:
  - 0–20 h: **Pendiente**
  - 20–24 h: **Por vencer**
  - > 24 h sin cierre: **Vencido**
- **Regla de cierre**: para pasar a "Completado" el sistema obliga a registrar el usuario que cierra,
  la fecha/hora exacta, un comentario justificativo y una URL/archivo de **evidencia** digital. El
  cierre se ejecuta en transacción junto con la auditoría.

---

## 17. Alertas y procesos programados

- **Decisión Fase 0**: **cron externo + cálculo on-read**.
  - Estados/condiciones derivables (p. ej. estado SLA) se calculan al leer.
  - La **generación persistida** de alertas se ejecuta mediante **Route Handlers** en
    `src/app/api/jobs/*`, **protegidos por un secret** (header/token comparado contra variable de
    entorno), invocados por un **cron externo** (cron del hosting / Programador de tareas).
  - Cada ejecución que genera alertas escribe alerta + auditoría dentro de una transacción.
- **Anomalías a detectar** (del requerimiento): colegio crítico; colegio sin asesor; ticket vencido;
  ticket en ventana "Por vencer"; colegio sin interacciones en 15 días; plan de recuperación
  detenido (sin avance en una semana); asesor que alcanzó el límite de 50.
- *Decisión pendiente*: el calendario/medio de notificación concreto (email, etc.) se define en la
  Fase 8.

---

## 18. Auditoría transaccional

- Cada mutación (`INSERT`/`UPDATE`/`DELETE`/`SOFT_DELETE`) sobre entidades core (Colegios, Usuarios,
  Diagnósticos, Configuración, Tickets) escribe **atómicamente** en `AuditLog`.
- Campos: usuario que ejecutó, tipo de acción, entidad afectada, valor anterior (snapshot JSON),
  valor nuevo (snapshot JSON), fecha/hora exacta del servidor.
- La escritura de auditoría ocurre **dentro de la misma transacción** que la mutación (si falla una,
  falla todo). El `AuditLog` es **inmutable** (no se actualiza ni se borra).
- Patrón: un helper en `auditoria/services` recibe la operación y el contexto de sesión y persiste
  el registro como parte del `$transaction` del service que muta.

---

## 19. Almacenamiento de evidencias

- **No se guardan binarios dentro de PostgreSQL** (regla de `CLAUDE.md §5`).
- Abstracción en `src/lib/storage.ts` con una interfaz (`putObject`, `getUrl`, `deleteObject`) para
  desacoplar el proveedor.
- *Decisión pendiente de confirmación*: implementación inicial en **filesystem local** (dev) detrás
  de la interfaz, reemplazable por **almacenamiento de objetos (S3-compatible)** en producción. La
  BD guarda solo metadatos/URL de la evidencia.
- Se usa para evidencias de cierre de tickets y evidencias de planes de recuperación.

---

## 20. Reportes PDF y Excel

- Service `reportes/services` estructura los datos; los Route Handlers en `app/api/reportes/*`
  entregan la descarga (streaming) en **PDF** y **Excel (XLSX)**.
- Reportes obligatorios:
  1. Colegios Críticos y Planes de Contingencia.
  2. Auditoría de Uso y Adopción por Módulo.
  3. Desempeño y Carga Laboral de la Flota de Asesores.
  4. SLAs Incumplidos y Tickets Vencidos.
- *Decisión pendiente*: selección e instalación de librerías PDF/XLSX en la Fase 10 (implica tocar
  `package.json`, fuera del alcance de Fase 0).

---

## 21. Manejo de errores

- Errores de dominio tipados en `src/lib/errors.ts` (p. ej. `NotAuthenticatedError`,
  `ForbiddenError`, `LimiteAsesorError`, `ValidationError`, `NotFoundError`).
- Las Actions mapean errores a un resultado seguro (`{ ok:false, error }`) y los Route Handlers a
  códigos HTTP apropiados.
- **Mensajes seguros para el cliente**: nunca se filtran *stack traces*, SQL ni detalles internos.
  El detalle técnico se registra en logs internos (ver §22).
- Cada pantalla contempla estados de error, permisos insuficientes y validación de formularios.

---

## 22. Logging

- `src/lib/logger.ts` centraliza el logging.
- **Prohibido** registrar contraseñas, tokens, cookies o secretos.
- Se registran eventos de seguridad relevantes (intentos fallidos de autorización), errores no
  controlados y ejecuciones de jobs, con nivel y contexto mínimo necesario.

---

## 23. Seguridad

Checklist permanente (de `CLAUDE.md §5`):

- Autorización en servidor en cada transacción sensible.
- Validación de entrada **y salida** con Zod.
- Hash seguro de contraseñas con bcrypt.
- Sesiones seguras mediante Auth.js (cookies `httpOnly`/`secure`/`sameSite`).
- Protección contra acceso horizontal (verificación de propiedad por ID).
- Variables sensibles solo por entorno; `.env.example` sin secretos reales.
- Mensajes de error seguros para el cliente.
- Logs internos sin secretos.
- Consultas paginadas para listados grandes.
- Transacciones para operaciones compuestas.

Prohibiciones: exponer secretos en el repo; confiar en el frontend para permisos; aceptar IDs sin
comprobar acceso; guardar archivos en PostgreSQL; crear credenciales reales en seeds versionados.

---

## 24. Pruebas

- *Decisión pendiente*: framework de pruebas. Recomendado **Vitest** (+ Testing Library para
  componentes); se instala y se añade el script `test` en la fase correspondiente.
- Prioridades de prueba (de `CLAUDE.md §10`): autenticación; autorización RBAC; aislamiento de
  colegios por asesor; límite de 50; cálculos de diagnóstico; creación de planes de recuperación;
  cálculo del SLA; cierre obligatorio con evidencia; auditoría; soft delete; validaciones Zod.
- Cada fase incluye las pruebas de sus reglas de negocio; una fase no se considera terminada con
  pruebas relacionadas fallando.

---

## 25. Despliegue

- Requisitos de runtime: **Node.js 20.9+**, **TypeScript 5.1+** (ver §26).
- Build con **Turbopack** (default en Next 16); sin configuración de webpack heredada.
- Variables de entorno: `DATABASE_URL`, secreto de Auth.js, `JOBS_SECRET` para los endpoints de
  procesos programados, credenciales del storage de objetos (cuando aplique).
- Migraciones Prisma aplicadas de forma controlada (no editar migraciones aplicadas; no migraciones
  destructivas en producción).
- **Cron externo** configurado para invocar `app/api/jobs/*` con el secret.
- Secretos gestionados por el entorno del hosting, nunca versionados.

---

## 26. Anexo: notas de versión (Next.js 16 / Prisma 7)

Hechos verificados en la documentación instalada (`node_modules/next/dist/docs/`) que afectan a la
implementación:

- **`params` y `searchParams` son Promises** en pages/layouts → deben `await`-earse. Usar los
  helpers de tipos `PageProps`/`LayoutProps` cuando convenga.
- **`middleware.ts` → `proxy.ts`**: en Next 16 el archivo se llama `proxy.ts` y la función `proxy`.
  Solo para redirección/modificación de request rápida; **no** para autorización definitiva.
- **Turbopack** es el bundler por defecto de `dev` y `build`; una config de webpack haría fallar el
  build.
- **Server Actions/Route Handlers** son alcanzables por POST directo: re-verificar siempre
  autenticación y autorización dentro de ellos.
- **Caching**: el GET de Route Handlers no se cachea por defecto; existe el modelo Cache Components
  (`'use cache'` + `cacheLife()`). Para datos sensibles/por-usuario se mantiene render dinámico.
- **Prisma 7**: configurar `output` del generator del cliente y respetar las convenciones de la
  versión; cliente como singleton en `src/lib/prisma.ts`.

> Antes de implementar código relacionado con Next.js, consultar la guía correspondiente en
> `node_modules/next/dist/docs/` (según `AGENTS.md`).
