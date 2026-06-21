# Plan de Implementación

> Sistema Integral de Gestión y Recuperación de Colegios.
> Desarrollo por **fases pequeñas y verificables**. Se implementa **solo** la fase solicitada; no
> se mezclan fases ni se adelanta trabajo. Cada fase termina actualizando `docs/PROGRESS.md` y
> deteniéndose para aprobación.
> Última actualización: 2026-06-21.

## Comandos de validación de referencia

Según disponibilidad de scripts (`CLAUDE.md §7`):

```bash
npm run lint
npm run typecheck     # se añade en Fase 1
npm run test          # se añade cuando se instale el framework de pruebas
npm run build
npx prisma format
npx prisma validate
```

Si una validación no puede ejecutarse, se registra la razón en `docs/PROGRESS.md`.

---

## Fase 0 — Análisis, arquitectura y decisiones técnicas

- **Objetivo**: comprender el repositorio y dejar la arquitectura y el plan documentados.
- **Alcance**: redactar `docs/ARCHITECTURE.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/PROGRESS.md`.
- **Requisitos incluidos**: análisis de stack instalado, estructura, decisiones técnicas iniciales,
  registro de contradicciones/ambigüedades.
- **Requisitos excluidos**: cualquier código, schema, migración, auth, componentes, rutas, APIs.
- **Dependencias**: ninguna.
- **Modelos afectados**: ninguno (descripción conceptual de entidades únicamente).
- **Directorios/archivos previstos**: los tres documentos en `docs/`.
- **Tareas en orden**: leer documentos → inspeccionar repo → resolver decisiones clave →
  redactar los tres documentos → verificar cobertura de requisitos.
- **Pruebas necesarias**: N/A (documental).
- **Criterios de aceptación**: los tres documentos cubren todos los puntos solicitados; decisiones
  aprobadas y pendientes registradas.
- **Comandos de validación**: N/A.
- **Riesgos**: ambigüedades del requerimiento no detectadas → mitigado registrándolas en PROGRESS.
- **Definición de terminado**: documentos completos y revisados; detenerse sin iniciar Fase 1.

---

## Fase 1 — Fundación y configuración existente

- **Objetivo**: preparar el andamiaje base sobre el scaffold de Next.js 16, sin lógica de negocio.
- **Alcance**: estructura de carpetas (módulos por feature híbrido), infraestructura base en
  `lib/`, variables de entorno, scripts de validación, `proxy.ts`.
- **Requisitos incluidos**: árbol de directorios de la arquitectura; `lib/{errors,logger,utils,
  pagination}.ts`; `.env.example`; scripts `typecheck` (y preparación de `test`); `proxy.ts`
  (redirección optimista placeholder); layout base del dashboard con estados (carga/vacío/error).
- **Requisitos excluidos**: Prisma/BD, Auth.js, RBAC, CRUDs, diagnósticos, tickets, reportes.
- **Dependencias**: Fase 0 aprobada.
- **Modelos afectados**: ninguno.
- **Directorios/archivos previstos**: `src/modules/*` (carpetas vacías con `index` placeholder donde
  aplique), `src/components/{ui,...}`, `src/lib/*.ts`, `src/types/`, `src/hooks/`, `proxy.ts`,
  `.env.example`, ajuste de `package.json` (script `typecheck`).
- **Tareas en orden**: crear estructura → utilidades base de `lib` → `.env.example` → `proxy.ts` →
  script `typecheck` → layout/UI base con estados.
- **Pruebas necesarias**: smoke de utilidades de `lib` (cuando el framework esté disponible).
- **Criterios de aceptación**: `npm run lint`, `npm run typecheck` y `npm run build` pasan; la app
  arranca; estructura conforme a `ARCHITECTURE.md §4`.
- **Comandos de validación**: `npm run lint`, `npm run typecheck`, `npm run build`.
- **Riesgos**: tocar `package.json` (script) — autorizar el cambio; default Turbopack/Node 20.9+.
- **Definición de terminado**: andamiaje creado y validado; sin reglas de negocio; PROGRESS
  actualizado.

---

## Fase 2 — PostgreSQL, Prisma, Auth.js y RBAC

- **Objetivo**: cimientos de datos, identidad y autorización.
- **Alcance**: schema Prisma inicial (identidad/RBAC/colegio base), conexión PostgreSQL, migración
  inicial, seed idempotente, Auth.js (migración a v5), helpers de permisos.
- **Requisitos incluidos**: `prisma/schema.prisma` con `User`, `Role`, `Permission`,
  `RolePermission`, `Colegio` (base) y `AuditLog`; `lib/prisma.ts` (singleton); `lib/auth.ts` +
  handler `app/api/auth/[...nextauth]/route.ts`; `lib/permissions.ts`; login funcional; soft delete
  base; seed de roles/permisos base.
- **Requisitos excluidos**: CRUDs completos, diagnósticos, tickets, reportes, alertas.
- **Dependencias**: Fase 1.
- **Modelos afectados**: `User`, `Role`, `Permission`, `RolePermission`, `Colegio` (base), `AuditLog`.
- **Directorios/archivos previstos**: `prisma/`, `lib/{prisma,auth,permissions}.ts`,
  `app/(auth)/login/`, `app/api/auth/[...nextauth]/route.ts`, `modules/rbac/*`, `modules/auditoria/*`.
- **Tareas en orden**: instalar/migrar a `next-auth@5` → definir schema → migración inicial →
  singleton Prisma → configurar Auth.js (Credentials + bcrypt) → permissions helpers → seed
  idempotente → login.
- **Pruebas necesarias**: autenticación; verificación de permisos en servidor; hashing bcrypt.
- **Criterios de aceptación**: login y sesión seguros; permisos verificados en servidor; migración
  válida; `prisma validate`/`format` ok; seed idempotente.
- **Comandos de validación**: `npx prisma format`, `npx prisma validate`, `npm run lint`,
  `npm run typecheck`, `npm run build`, `npm run test`.
- **Riesgos**: migración Auth.js v4→v5 (cambio de dependencia, API distinta); compatibilidad Prisma
  7; necesidad de `DATABASE_URL` real.
- **Definición de terminado**: usuario puede iniciar sesión; RBAC base verificable en servidor; sin
  errores de TS/lint/Prisma/build/tests de la fase.

---

## Fase 3 — Usuarios, roles, permisos, asesores y colegios

- **Objetivo**: paneles CRUD de identidad y negocio core, con aislamiento y regla de 50.
- **Alcance**: CRUD de usuarios/roles/permisos; perfil de asesor; CRUD de colegios; asignación de
  colegios a asesores; aislamiento por asesor; semáforo de carga.
- **Requisitos incluidos**: CRUDs con soft delete; `AsignacionColegio`; `assertCanAccessColegio`;
  validación de **máx. 50** en service; semáforo en UI; auditoría de mutaciones core; paginación
  servidor (TanStack Table).
- **Requisitos excluidos**: diagnósticos, recuperación, contactos/reuniones, tickets, alertas,
  reportes.
- **Dependencias**: Fase 2.
- **Modelos afectados**: `User`, `Role`, `Permission`, `RolePermission`, `Colegio`, `AsesorProfile`,
  `AsignacionColegio`, `EstadoColegio`, `AuditLog`.
- **Directorios/archivos previstos**: `modules/{usuarios,colegios,asesores,rbac}/*`,
  `app/(dashboard)/{usuarios,colegios}/`, `components/{ui,colegios}/`.
- **Tareas en orden**: schema/migración de asesores+asignaciones+estados → repositories con filtro
  de aislamiento → services (incl. regla 50) → actions → CRUD UI + tablas paginadas → semáforo.
- **Pruebas necesarias**: aislamiento por asesor; límite de 50 (bloqueo y excepción); soft delete;
  autorización RBAC; auditoría de mutaciones.
- **Criterios de aceptación**: un asesor solo ve sus colegios; asignar el #51 falla con excepción
  controlada; mutaciones auditadas; listados paginados en servidor.
- **Comandos de validación**: `npx prisma validate`, `npm run lint`, `npm run typecheck`,
  `npm run test`, `npm run build`.
- **Riesgos**: fugas de aislamiento (IDOR); condiciones de carrera en el conteo de 50 → usar
  transacción/constraint.
- **Definición de terminado**: CRUDs operativos con seguridad y reglas; PROGRESS actualizado.

---

## Fase 4 — Diagnóstico paramétrico

- **Objetivo**: motor de diagnóstico 100% configurable con histórico inmutable.
- **Alcance**: CRUD de parametría (módulos, criterios, notas/escalas, rangos, estados); captura de
  diagnóstico; cálculo de puntaje/%/nivel/estado; congelado histórico.
- **Requisitos incluidos**: `configuracion` (parametría); `Diagnostico` + `DiagnosticoDetalle` con
  snapshot inmutable; cálculo en service; integración con la Ficha 360° (pestaña Diagnóstico).
- **Requisitos excluidos**: planes de recuperación (Fase 5), alertas (Fase 8), reportes (Fase 10).
- **Dependencias**: Fase 3.
- **Modelos afectados**: `Modulo`, `Criterio`, `Nota`/`EscalaNota`, `RangoSalud`, `EstadoColegio`,
  `Diagnostico`, `DiagnosticoDetalle`, `AuditLog`.
- **Directorios/archivos previstos**: `modules/{diagnosticos,configuracion}/*`,
  `app/(dashboard)/{diagnosticos,configuracion}/`, `components/charts/`.
- **Tareas en orden**: schema parametría+diagnóstico → CRUD parametría → motor de cálculo →
  captura de diagnóstico → congelado/snapshot → vista en Ficha 360°.
- **Pruebas necesarias**: cálculos de diagnóstico (puntaje/%/nivel) con parametría variable;
  inmutabilidad del histórico (cambiar pesos no altera diagnósticos previos).
- **Criterios de aceptación**: el motor refleja la parametría vigente; diagnósticos completados son
  inmutables y conservan los pesos/rangos usados.
- **Comandos de validación**: `npx prisma validate`, `npm run lint`, `npm run typecheck`,
  `npm run test`, `npm run build`.
- **Riesgos**: errores de cálculo; acoplar parametría al código (hardcodeo) → todo configurable.
- **Definición de terminado**: diagnóstico configurable y congelado; pruebas de cálculo en verde.

---

## Fase 5 — Planes de recuperación

- **Objetivo**: gestión de planes disparados por diagnóstico crítico/regular.
- **Alcance**: creación (trigger), submódulos de inducciones/tareas/evidencias, progreso ponderado.
- **Requisitos incluidos**: `PlanRecuperacion` + `Induccion`/`TareaPlan`/`EvidenciaPlan`; cálculo de
  progreso; trigger desde diagnóstico; integración storage de evidencias (`lib/storage`).
- **Requisitos excluidos**: tickets, alertas de plan detenido (Fase 8), reportes.
- **Dependencias**: Fase 4, `lib/storage` (Fase 1/decisión §19 de arquitectura).
- **Modelos afectados**: `PlanRecuperacion`, `Induccion`, `TareaPlan`, `EvidenciaPlan`, `AuditLog`.
- **Directorios/archivos previstos**: `modules/recuperacion/*`, `app/(dashboard)/recuperacion/`,
  pestaña Recuperación en Ficha 360°.
- **Tareas en orden**: schema → repositories/services → trigger desde diagnóstico → submódulos →
  cálculo de progreso → UI + carga de evidencias.
- **Pruebas necesarias**: creación de plan (trigger); cálculo de progreso ponderado.
- **Criterios de aceptación**: un diagnóstico Crítico/Regular exige/abre plan; progreso correcto.
- **Comandos de validación**: `npx prisma validate`, `npm run lint`, `npm run typecheck`,
  `npm run test`, `npm run build`.
- **Riesgos**: definición del cálculo de progreso ponderado; almacenamiento de evidencias.
- **Definición de terminado**: planes operativos con progreso y evidencias; PROGRESS actualizado.

---

## Fase 6 — Contactos, reuniones y acuerdos

- **Objetivo**: registro estructurado de interacciones y minutas, con acuerdos.
- **Alcance**: directorio de contactos; reuniones (línea de tiempo); acuerdos comprometidos.
- **Requisitos incluidos**: `Contacto`; `Reunion`/`Interaccion` con campos del requerimiento;
  `Acuerdo` (preparado para generar tickets en Fase 7); pestañas Contactos/Reuniones en Ficha 360°.
- **Requisitos excluidos**: generación de tickets (Fase 7), alertas (Fase 8).
- **Dependencias**: Fase 3.
- **Modelos afectados**: `Contacto`, `Reunion`/`Interaccion`, `Acuerdo`, `AuditLog`.
- **Directorios/archivos previstos**: `modules/{contactos,reuniones}/*`, vistas en Ficha 360°.
- **Tareas en orden**: schema → repositories/services → actions → UI (timeline + formularios).
- **Pruebas necesarias**: validación Zod de campos de interacción; auditoría.
- **Criterios de aceptación**: interacciones registradas con todos los campos; timeline funcional;
  acuerdos listos para convertirse en ticket.
- **Comandos de validación**: `npx prisma validate`, `npm run lint`, `npm run typecheck`,
  `npm run test`, `npm run build`.
- **Riesgos**: modelo de acuerdo ↔ ticket mal acoplado → definir contrato claro.
- **Definición de terminado**: contactos/reuniones/acuerdos operativos; PROGRESS actualizado.

---

## Fase 7 — Tickets y SLA

- **Objetivo**: ticketera de acuerdos con SLA de 24h y cierre con evidencia.
- **Alcance**: creación de tickets (desde acuerdos), cálculo de `fechaLimite`, estados on-read,
  cierre obligatorio con evidencia, transacción + auditoría.
- **Requisitos incluidos**: `Ticket` (`fechaLimite = creación + 24h`); estados derivados (Pendiente
  0–20h / Por vencer 20–24h / Vencido >24h); cierre con usuario+fecha/hora+comentario+evidencia;
  `EvidenciaCierre` vía storage; pestaña Tickets en Ficha 360°.
- **Requisitos excluidos**: alertas automáticas de vencimiento (Fase 8), reportes (Fase 10).
- **Dependencias**: Fase 6, `lib/storage`.
- **Modelos afectados**: `Ticket`, `EvidenciaCierre`, `Acuerdo`, `AuditLog`.
- **Directorios/archivos previstos**: `modules/tickets/*`, `app/(dashboard)/tickets/`,
  `components/tickets/`.
- **Tareas en orden**: schema → cálculo de SLA en service (creación + on-read) → creación desde
  acuerdo → cierre transaccional con evidencia → UI con estados/semáforo.
- **Pruebas necesarias**: cálculo del SLA (límite y estados por tramos); bloqueo de cierre sin
  evidencia; auditoría del cierre.
- **Criterios de aceptación**: `fechaLimite` correcta; estados on-read correctos; no se cierra sin
  evidencia/comentario/responsable; cierre auditado en transacción.
- **Comandos de validación**: `npx prisma validate`, `npm run lint`, `npm run typecheck`,
  `npm run test`, `npm run build`.
- **Riesgos**: zonas horarias en el cálculo de horas; consistencia transaccional del cierre.
- **Definición de terminado**: tickets con SLA y cierre seguro; PROGRESS actualizado.

---

## Fase 8 — Alertas, notificaciones y auditoría

- **Objetivo**: motor de alertas (cron externo + on-read) y consolidación de auditoría.
- **Alcance**: endpoints `app/api/jobs/*` protegidos por secret; generación de alertas; consulta de
  alertas; afinado de auditoría transaccional.
- **Requisitos incluidos**: `Alerta`; jobs para las anomalías del requerimiento (colegio crítico/
  sin asesor; ticket vencido/por vencer; colegio sin interacciones 15 días; plan detenido 1 semana;
  asesor en 50); `JOBS_SECRET`; auditoría revisada end-to-end.
- **Requisitos excluidos**: reportes (Fase 10), BI (Fase 9).
- **Dependencias**: Fases 3–7.
- **Modelos afectados**: `Alerta`, `AuditLog`, lecturas de todas las entidades core.
- **Directorios/archivos previstos**: `modules/{alertas,auditoria}/*`, `app/api/jobs/*`.
- **Tareas en orden**: schema de alertas → endpoints job protegidos → reglas de detección →
  generación + auditoría transaccional → UI de alertas → documentar cron externo.
- **Pruebas necesarias**: cada regla de detección de alerta; protección por secret de los jobs;
  atomicidad de alerta+auditoría.
- **Criterios de aceptación**: las siete anomalías generan alerta; los jobs rechazan llamadas sin
  secret; auditoría consistente.
- **Comandos de validación**: `npx prisma validate`, `npm run lint`, `npm run typecheck`,
  `npm run test`, `npm run build`.
- **Riesgos**: falsos positivos/negativos en detección; seguridad de los endpoints job.
- **Definición de terminado**: alertas operativas vía cron externo; PROGRESS actualizado.

---

## Fase 9 — Dashboard BI

- **Objetivo**: control de mandos gerencial (< 3 min para responder las preguntas clave).
- **Alcance**: cards de métricas globales; filtros globales de servidor; visualizaciones Recharts.
- **Requisitos incluidos**: cards (total colegios, críticos, sin asesor, tickets vencidos hoy,
  promedio de uso, módulo más/menos adoptado); filtros (colegio, asesor, rango de fechas, estado de
  salud, nivel de adopción); gráficos (uso por módulo, evolución histórica, ranking de críticos,
  comparativa de asesores).
- **Requisitos excluidos**: exportaciones PDF/XLSX (Fase 10).
- **Dependencias**: Fases 3–8 (datos disponibles).
- **Modelos afectados**: lecturas agregadas (sin nuevos modelos, salvo vistas/consultas).
- **Directorios/archivos previstos**: `modules/{colegios,diagnosticos,tickets,asesores}/services`
  (agregaciones), `app/(dashboard)/dashboard/`, `components/{dashboard,charts}/`.
- **Tareas en orden**: consultas agregadas en repositories/services → filtros de servidor → cards →
  gráficos Recharts → estados de carga/vacío.
- **Pruebas necesarias**: correctitud de las agregaciones; aplicación correcta de filtros.
- **Criterios de aceptación**: el dashboard responde las preguntas del objetivo; filtros server-side
  funcionan; rendimiento aceptable (sin N+1).
- **Comandos de validación**: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`.
- **Riesgos**: consultas costosas → índices/agregaciones; precisión de métricas.
- **Definición de terminado**: dashboard funcional con métricas reales; PROGRESS actualizado.

---

## Fase 10 — Reportes, pruebas finales y despliegue

- **Objetivo**: exportaciones nativas, endurecimiento y preparación de despliegue.
- **Alcance**: reportes PDF/XLSX; barrido final de pruebas; checklist de despliegue.
- **Requisitos incluidos**: cuatro reportes (críticos+contingencia; adopción por módulo; desempeño/
  carga de asesores; SLAs incumplidos/tickets vencidos); selección/instalación de librerías PDF/
  XLSX; pruebas E2E de las reglas críticas; `.env`/secretos/cron documentados.
- **Requisitos excluidos**: nuevas features de negocio.
- **Dependencias**: Fases 3–9.
- **Modelos afectados**: lecturas consolidadas (sin nuevos modelos).
- **Directorios/archivos previstos**: `modules/reportes/*`, `app/api/reportes/*`,
  `components/reportes/`.
- **Tareas en orden**: instalar librerías PDF/XLSX → services de reporte → handlers de descarga →
  pruebas finales → checklist de despliegue.
- **Pruebas necesarias**: integridad de cada reporte; regresión de reglas críticas (auth, RBAC,
  aislamiento, 50, SLA, inmutabilidad, auditoría).
- **Criterios de aceptación**: los cuatro reportes descargan datos correctos en PDF y XLSX; toda la
  batería de validaciones en verde; despliegue documentado.
- **Comandos de validación**: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`,
  `npx prisma validate`.
- **Riesgos**: dependencias nuevas (PDF/XLSX) y su compatibilidad; cobertura de pruebas E2E.
- **Definición de terminado**: sistema completo, validado y listo para desplegar; PROGRESS final.

---

## Notas de gobernanza del plan

- Implementar **solo** la fase solicitada; al terminar, actualizar `PROGRESS.md` y **detenerse**.
- No adelantar fases, no reemplazar código funcional sin necesidad, no dejar pseudocódigo ni `TODO`
  críticos.
- Cambios que tocan `package.json` (Auth.js v5, scripts, librerías PDF/XLSX, framework de pruebas)
  se solicitan explícitamente al inicio de su fase.
