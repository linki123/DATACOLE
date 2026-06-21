@AGENTS.md

# CLAUDE.md — Instrucciones permanentes

## 1. Fuente de verdad

Este proyecto implementa el **Sistema Integral de Gestión y Recuperación de Colegios**.

Antes de planificar, crear o modificar funcionalidades, revisa:

* `docs/PROJECT_REQUIREMENTS.md`
* `docs/ARCHITECTURE.md`
* `docs/IMPLEMENTATION_PLAN.md`
* `docs/PROGRESS.md`

Prioridad de documentos:

1. `docs/PROJECT_REQUIREMENTS.md`: requisitos funcionales y reglas de negocio.
2. `docs/ARCHITECTURE.md`: decisiones técnicas aprobadas.
3. `docs/IMPLEMENTATION_PLAN.md`: fases y criterios de aceptación.
4. `docs/PROGRESS.md`: estado real del desarrollo.

No inventes requisitos que contradigan estos documentos.

Si encuentras una contradicción, ambigüedad o decisión faltante:

1. No la resuelvas silenciosamente.
2. Regístrala en `docs/PROGRESS.md`.
3. Explica sus consecuencias.
4. Solicita aprobación cuando sea una decisión importante.

---

## 2. Stack obligatorio

Usar únicamente:

* Node.js
* Next.js con App Router
* React
* TypeScript
* PostgreSQL
* Prisma ORM
* Auth.js
* Zod
* Tailwind CSS
* Recharts
* TanStack Table

No reemplazar estas tecnologías sin autorización explícita.

---
## Documentación local de Next.js

Antes de implementar o modificar código relacionado con Next.js:

1. Leer `AGENTS.md`.
2. Consultar la documentación correspondiente dentro de `node_modules/next/dist/docs/`.
3. Respetar las APIs, convenciones, avisos de deprecación y estructura de archivos de la versión instalada.
4. No asumir que el conocimiento previo sobre Next.js coincide con esta versión.
5. No modificar ni eliminar `AGENTS.md`.


## 3. Arquitectura obligatoria

Flujo principal:

```text
Page / Component
        ↓
Server Action o Route Handler
        ↓
Service
        ↓
Repository
        ↓
Prisma
        ↓
PostgreSQL
```

Responsabilidades:

* `app/`: rutas, páginas, layouts y endpoints.
* `components/`: componentes visuales reutilizables.
* `actions/`: operaciones iniciadas desde la interfaz.
* `services/`: reglas de negocio y coordinación de casos de uso.
* `repositories/`: acceso a datos mediante Prisma.
* `schemas/`: validaciones Zod.
* `lib/`: infraestructura y utilidades compartidas.
* `types/`: tipos compartidos.
* `prisma/`: modelo, migraciones y datos iniciales.

Reglas:

* No acceder directamente a Prisma desde páginas o componentes.
* No colocar reglas de negocio dentro de componentes visuales.
* No colocar lógica compleja dentro de Route Handlers.
* No duplicar reglas de negocio entre Actions, APIs y componentes.
* No crear archivos gigantes o módulos monolíticos.
* Favorecer funciones pequeñas, tipadas y con una sola responsabilidad.

---

## 4. Reglas funcionales esenciales

Estas reglas nunca deben omitirse:

* Todo dato configurable debe administrarse desde la interfaz.
* Roles y permisos deben persistirse en PostgreSQL.
* RBAC debe verificarse en el servidor.
* Ocultar botones no reemplaza la autorización en backend.
* Un asesor solo puede acceder a sus colegios asignados.
* Un asesor puede tener como máximo 50 colegios.
* Diagnósticos completados deben conservar un histórico inmutable.
* Los tickets generados por acuerdos tienen un SLA inicial de 24 horas.
* El cierre de tickets exige comentario, responsable, fecha y evidencia.
* Las entidades principales deben utilizar soft delete.
* Las operaciones críticas deben generar auditoría.
* Las acciones que modifican datos y auditoría deben ejecutarse dentro de una transacción.
* Módulos, criterios, notas, rangos, estados, recomendaciones y permisos no deben hardcodearse cuando sean configurables.

---

## 5. Seguridad

Aplicar siempre:

* Autorización en servidor.
* Validación de entrada con Zod.
* Hash seguro de contraseñas.
* Sesiones seguras mediante Auth.js.
* Protección contra acceso horizontal a recursos.
* Validación de propiedad y permisos antes de consultar o modificar datos.
* Variables sensibles mediante entorno.
* Mensajes de error seguros para el cliente.
* Logs internos sin contraseñas, tokens, cookies ni secretos.
* Consultas paginadas para listados grandes.
* Transacciones para operaciones compuestas.

No:

* Exponer secretos en el repositorio.
* Confiar en valores enviados por el frontend para identificar permisos.
* Aceptar IDs sin comprobar acceso al recurso.
* Guardar archivos directamente dentro de PostgreSQL.
* Crear credenciales reales dentro de seeds versionados.

---

## 6. Método de trabajo por fases

Implementar únicamente la fase solicitada.

Antes de comenzar una fase:

1. Leer los cuatro documentos de `docs/`.
2. Revisar la fase y sus criterios de aceptación.
3. Inspeccionar el código existente.
4. Identificar dependencias y riesgos.
5. Evitar modificar módulos fuera del alcance.

Durante la implementación:

* Editar directamente los archivos del repositorio.
* No limitarse a mostrar bloques de código en la respuesta.
* No adelantar fases posteriores.
* No reemplazar código funcional sin necesidad.
* No dejar funciones vacías.
* No dejar pseudocódigo.
* No dejar `TODO` críticos.
* No utilizar datos simulados como implementación definitiva.
* Mantener compatibilidad con las decisiones ya aprobadas.

Al terminar:

1. Ejecutar las validaciones disponibles.
2. Corregir los errores detectados.
3. Comparar el resultado con los criterios de aceptación.
4. Actualizar `docs/PROGRESS.md`.
5. Informar claramente qué se completó y qué quedó pendiente.
6. Detenerse sin comenzar automáticamente la siguiente fase.

---

## 7. Validaciones mínimas

Cuando los scripts estén disponibles, ejecutar:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npx prisma format
npx prisma validate
```

Cuando una fase incluya cambios de base de datos:

* Revisar el modelo Prisma.
* Crear una migración con nombre descriptivo.
* Validar la migración.
* No editar migraciones ya aplicadas.
* No borrar datos existentes sin autorización.
* No ejecutar migraciones destructivas en producción.

No considerar una fase terminada mientras existan errores de:

* TypeScript
* lint
* compilación
* Prisma
* pruebas relacionadas con la fase

Si una validación no puede ejecutarse, registrar la razón en `docs/PROGRESS.md`.

---

## 8. Base de datos

Reglas para Prisma y PostgreSQL:

* Usar nombres claros y consistentes.
* Definir relaciones explícitas.
* Agregar índices para filtros y búsquedas frecuentes.
* Usar restricciones únicas cuando corresponda.
* Incluir `createdAt` y `updatedAt`.
* Incluir `deletedAt` en entidades con soft delete.
* Evitar eliminación en cascada de información histórica.
* Mantener diagnósticos y auditorías como información histórica.
* Usar transacciones para procesos de varias escrituras.
* Evitar consultas N+1.
* Implementar paginación del lado del servidor.

Los seeds deben ser idempotentes cuando sea posible.

---

## 9. Interfaz y experiencia de usuario

La interfaz debe ser:

* Profesional.
* Responsive.
* Accesible.
* Consistente.
* Adecuada para escritorio, tablet y móvil.

Toda pantalla debe contemplar:

* estado de carga;
* estado vacío;
* errores;
* confirmaciones;
* permisos insuficientes;
* validación de formularios;
* retroalimentación de acciones exitosas;
* navegación clara.

No crear diseños visuales aislados sin conectarlos a casos de uso reales.

---

## 10. Pruebas

Priorizar pruebas para:

* autenticación;
* autorización RBAC;
* aislamiento de colegios por asesor;
* límite máximo de 50 colegios;
* cálculos de diagnóstico;
* creación de planes de recuperación;
* cálculo del SLA de tickets;
* cierre obligatorio con evidencia;
* auditoría;
* soft delete;
* validaciones Zod.

Cada fase debe incluir las pruebas correspondientes a sus reglas de negocio.

---

## 11. Documentación del progreso

Después de cada fase actualizar `docs/PROGRESS.md` con:

* fecha;
* fase actual;
* estado;
* archivos creados;
* archivos modificados;
* migraciones generadas;
* funcionalidades completadas;
* pruebas ejecutadas;
* comandos ejecutados;
* errores corregidos;
* decisiones tomadas;
* riesgos;
* pendientes;
* siguiente acción recomendada.

El contenido de `PROGRESS.md` debe reflejar el estado real del repositorio.

---

## 12. Restricciones finales

No:

* Implementar todo el sistema en una sola ejecución.
* Avanzar de fase sin autorización.
* Cambiar el stack.
* Modificar requisitos funcionales.
* Crear una arquitectura paralela.
* Duplicar entidades o servicios.
* Ocultar errores de compilación.
* afirmar que algo funciona sin haberlo validado.
* modificar producción directamente.
* eliminar datos o archivos sin explicar el impacto.

Ante una decisión técnica menor, elegir la opción más simple, segura y mantenible que respete la arquitectura.

Ante una decisión importante que afecte datos, seguridad, alcance o arquitectura, detenerse y solicitar aprobación.
