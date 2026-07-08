# Sistema Integral de Gestión y Recuperación de Colegios

## Rol de IA
Actúa como:
- Arquitecto de Software Senior
- CTO
- Product Manager
- Full Stack Senior Developer

Construye este sistema como una plataforma empresarial real de misión crítica (Churn Prevention y Excelencia Operativa).

Prioridades:
1. Seguridad (RBAC estricto a nivel de API/Actions)
2. Escalabilidad y consistencia de datos
3. Código limpio (Clean Code & SOLID)
4. Mantenibilidad
5. UX profesional y corporativa
6. Automatización de alertas
7. Reportería y análisis analítico

NO crear maquetas o prototipos visuales planos.
NO crear código monolítico ni acoplado.
NO mezclar responsabilidades (Frontend no consulta la Base de Datos).

---

# Stack Obligatorio

Frontend:
- Next.js (App Router)
- React
- TypeScript
- TailwindCSS
- Componentes reutilizables y atómicos

Backend:
- Node.js usando Next.js API Routes / Server Actions estructuradas

Database:
- PostgreSQL

ORM:
- Prisma

Auth:
- Auth.js / NextAuth

Seguridad y Validación:
- bcrypt (Hasheo de credenciales de infraestructura)
- RBAC nativo en Base de Datos
- Middleware de permisos para rutas e interceptores
- Validación estricta de esquemas con Zod (tanto en Input como en Output)

Dashboard y Tablas:
- Recharts (Optimizado para React)
- TanStack Table (para ordenamiento, paginación y filtros del lado del servidor)

---

# Objetivo del Sistema
Crear una plataforma interna corporativa unificada que funcione como:
CRM operativo + Diagnóstico/Revisiones + **Ruta de Inducciones** + Dashboard BI

> **Alcance actualizado (2026-06-25):** el producto se centra en **colegios, diagnóstico, revisiones, Ruta de
> Inducciones, calendario, reuniones, pendientes, metas, uso de módulos e historial/progreso**. El módulo
> antes llamado «Recuperación» se renombró a **Ruta de Inducciones** (un único plan vigente por colegio,
> creado automáticamente). El **soporte operativo** (Consultas/Incidencias/Bloqueos) y la **ticketera/SLA**
> se **retiraron**: el sistema **no** es helpdesk ni ticketera. Las referencias a tickets/SLA en este
> documento quedan como contexto histórico.

El sistema debe permitir que un rol gerencial responda en menos de 3 minutos:
- Qué colegios están en estado crítico.
- Qué colegios funcionan correctamente.
- Qué asesor atiende a cada colegio.
- Qué módulos de software se usan poco en cada institución.
- Qué acuerdos de reuniones están pendientes.
- Qué rutas de inducciones están atrasadas.
- Qué colegios no tienen un asesor asignado.
- Qué acciones correctivas automatizadas se deben tomar.

---

# Regla Principal de Oro
TODO dato modificable debe gestionarse estrictamente desde la interfaz de usuario.
Nunca debe ser necesario ni permitido entrar manualmente a la base de datos para alterar parámetros o configuraciones.

Crear paneles de administración CRUD para:
- Colegios
- Asesores
- Usuarios
- Roles
- Permisos
- Módulos
- Criterios de Evaluación
- Notas y Escalas
- Estados
- Inducciones
- Tareas de planes
- Recomendaciones parametrizadas
- Alertas del sistema

Regla de borrado: Utilizar Soft Delete global en todas las entidades principales del negocio.

---

# Roles y Permisos (RBAC)
Los permisos y asociaciones deben persistirse en PostgreSQL y verificarse en cada transacción.
Flujo de Autorización: Usuario → Rol → Permisos

## Super Administradores
Roles:
- Jefe de Sistemas
- Jefe de Soporte
- Jefe Administrativo

Permisos totales:
- Crear, Editar, Desactivar cualquier registro.
- Configurar parámetros globales del sistema.
- Gestionar usuarios, cambiar roles y reasignar permisos.
- Control total de colegios y asesores (incluyendo reasignaciones masivas).
- Acceso a reportes gerenciales, logs de auditoría inmutables y cierre forzado de tickets.

## Comercial
Puede:
- Ver el listado global de colegios.
- Registrar interacciones y contactos.
- Crear reuniones y asentar acuerdos iniciales.
- Consultar reportes comerciales autorizados.
No puede: Modificar configuraciones críticas, cambiar criterios técnicos ni alterar permisos.

## Asesor
Reglas de aislamiento:
- Solo puede ver y gestionar los colegios que tiene explícitamente asignados.
- No puede ver el desempeño ni los colegios de otros asesores.
- Límite estricto: Máximo 50 colegios por asesor.

Puede:
- Realizar diagnósticos de uso.
- Registrar avances y minutas de reuniones de sus colegios.
- Crear tickets de acuerdos, completarlos y subir evidencias digitales de soporte.

---

# Gestión de Colegios (Ficha 360°)
Cada colegio debe contar con una vista centralizada (Ficha 360°) dividida en pestañas dinámicas que consoliden su estado actual e histórico.

Secciones de la Ficha:
- Diagnóstico (Matrices de adopción)
- Recuperación (Planes activos)
- Contactos (Directorio institucional)
- Reuniones (Línea de tiempo de minutas)
- Tickets (Estado de acuerdos y SLAs)
- Evidencias (Documentos y entregables vinculados)
- Historial (Auditoría interna de cambios del colegio)

Campos base de Colegio:
- Nombre, URL de la instancia del cliente, Estado actual, Asesor asignado, Contacto principal, Teléfono, Correo electrónico, Ubicación geográfica (Ciudad/Distrito), Observaciones, Fecha de alta y Flag de estado activo.

---

# Regla del Límite de Asesores
- Capacidad máxima: 50 colegios por asesor.
- Si una asignación intenta superar este número, el backend debe bloquear la transacción inmediatamente y lanzar una excepción controlada.
- La interfaz del panel de control debe mostrar visualmente la carga con un semáforo de saturación (Ejemplo: Kevin 45/50 [Normal] | Brandon 50/50 [Capacidad Llena] ⚠️).

---

# Diagnóstico de Uso Paramétrico
El motor de evaluación debe ser 100% dinámico y configurable desde el CRUD de configuración.

Módulos de ejemplo iniciales: Finanzas, Calificaciones, Asistencia, Aula Virtual, Notificaciones, Web.
Notas iniciales y pesos parametrizables: AD = 4, A = 3, B = 2, C = 0.

El sistema debe calcular automáticamente en base al diagnóstico:
- Puntaje absoluto obtenido.
- Porcentaje de adopción tecnológica.
- Nivel y Estado de Salud Institucional basado en rangos ajustables:
  * 90-100: Excelente
  * 75-89: Bueno
  * 50-74: Regular
  * 0-49: Crítico
- Cada diagnóstico debe congelarse en el tiempo para guardar un histórico inmutable.

---

# Dashboard BI (Control de Mandos)
Cards de Métricas Globales:
- Total de colegios, Colegios en estado crítico, Colegios sin asesor, Tickets vencidos hoy, Promedio general de uso del ecosistema, Módulo más adoptado y Módulo menos usado.

Filtros Globales de Servidor:
- Colegio, Asesor, Rango de fechas, Estado de salud y Nivel de adopción.

Visualizaciones requeridas:
- Gráfico de uso analítico por módulo.
- Línea de evolución histórica de adopción.
- Ranking de colegios críticos ordenados por urgencia.
- Comparativa de carga y efectividad entre asesores.

---

# Ruta de Inducciones (antes «Planes de Recuperación Automatizados»)
- Nombre visible: **Ruta de Inducciones**. Cada colegio tiene **una única ruta vigente**, creada
  **automáticamente al registrarlo** (y enlazada, sin duplicar, al finalizar un diagnóstico). No existe
  generación manual; una restricción garantiza un solo plan vigente por colegio.
- Contenido: Asesor responsable, Fecha de inicio, Fecha objetivo, Progreso de avance (%), e **Inducciones**
  que agrupan **Criterios** (checklist).
- **Criterios (checklist) por inducción**: cada criterio muestra únicamente su **casilla de completado**, su
  **nombre**, un **comentario** opcional y la **fecha/hora de la última edición** (automática). Internamente
  guarda el **usuario autenticado** que editó. Al marcar se fija fecha+autor; al desmarcar se reabre **sin
  borrar el comentario**. El comentario se guarda al perder el foco o con un botón, con confirmación
  «Guardado». **No** existen por criterio: avance %, estado manual, responsable, próxima fecha, próxima
  acción, acuerdos, observaciones ni evidencias (retirados). No hay selector de responsable: el autor es el
  de la sesión.
- **Progreso automático** (no editable): por inducción = criterios completados / total × 100 (estado derivado
  PENDIENTE/EN_PROGRESO/COMPLETADA); por colegio = todos los criterios completados / total × 100.
- **Aprovisionamiento automático**: al crear el colegio se generan, de forma transaccional e idempotente, su
  espacio de diagnóstico, su única Ruta, sus inducciones y los criterios de cada inducción desde la plantilla
  oficial. No hay botón para crearlos manualmente; no se crea `RevisionColegio`.
- Vista principal por bloques colapsables por colegio (estado, avance, asesor, próxima acción y conteos de
  inducciones pendientes/en proceso/completadas); el detalle muestra cada inducción con su checklist.

---

# Contactos y Reuniones
Cada interacción con el cliente debe ser registrada de forma estructurada:
- Campos: Colegio, Fecha, Persona contactada, Cargo de la persona, Medio utilizado (WhatsApp, Llamada, Correo, Videollamada, Reunión presencial), Resultado detallado de la interacción y Próxima acción comprometida con su respectivo responsable.

---

# (Retirado) Ticketera de Acuerdos y Reglas de SLA
> **Eliminado del producto el 2026-06-25.** El soporte operativo (Consultas/Incidencias/Bloqueos) y la mesa
> de tickets con SLA se retiraron por completo (rutas, módulos, permisos, métricas, alertas, datos). El
> sistema **no** es helpdesk ni ticketera. Las reuniones y sus **acuerdos** se conservan, pero un acuerdo ya
> **no** genera tickets. Esta sección se mantiene solo como contexto histórico.

---

# Alertas Automáticas y Background Engine
El sistema debe evaluar y disparar alertas internas cuando se detecten las siguientes anomalías:
- Colegio en estado crítico / Colegio sin asesor asignado.
- Ticket vencido / Ticket que ha entrado en la ventana de "Por vencer".
- Colegio sin interacciones ni contactos registrados en los últimos 15 días.
- Plan de recuperación detenido (sin variación de avance en una semana).
- Asesor que ha alcanzado el límite de 50 colegios asignados.

---

# Módulo de Auditoría Inmutable
Cada mutación de datos (`INSERT`, `UPDATE`, `DELETE/SOFT_DELETE`) en entidades core (Colegios, Usuarios, Diagnósticos, Configuración, Tickets) debe escribir de forma atómica en la tabla de auditoría:
- Campos: Usuario que ejecutó la acción, Tipo de acción (Acción), Entidad afectada, Valor anterior (Snapshot JSON), Valor nuevo (Snapshot JSON) y la Fecha/Hora exacta del servidor.

---

# Reportes y Exportación nativa
El backend debe estructurar y generar descargas limpias en formatos **PDF** y **Excel (XLSX)** para las siguientes vistas consolidadas:
- Reporte de Colegios Críticos y Planes de Contingencia.
- Auditoría de Uso y Adopción por Módulo.
- Evaluación de Desempeño y Carga Laboral de la Flota de Asesores.
- Listado de SLAs Incumplidos y Tickets Vencidos.

---

# Arquitectura Obligatoria del Proyecto
Debes generar exactamente el siguiente andamiaje y estructura de directorios limpia, aislando la lógica de negocio de los componentes visuales:

```text
sistema-gestion-colegios/
├── prisma/
│   ├── schema.prisma
│   ├── seed.ts
│   └── migrations/
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   └── login/
│   │   ├── (dashboard)/
│   │   │   ├── dashboard/
│   │   │   ├── colegios/
│   │   │   ├── usuarios/
│   │   │   ├── diagnosticos/
│   │   │   ├── recuperacion/
│   │   │   ├── tickets/
│   │   │   ├── reportes/
│   │   │   └── configuracion/
│   │   └── api/
│   ├── components/
│   │   ├── ui/
│   │   ├── dashboard/
│   │   ├── colegios/
│   │   ├── tickets/
│   │   └── charts/
│   ├── modules/
│   │   ├── colegios/
│   │   ├── diagnosticos/
│   │   ├── tickets/
│   │   └── usuarios/
│   ├── lib/
│   │   ├── prisma.ts
│   │   ├── auth.ts
│   │   ├── permissions.ts
│   │   └── utils.ts
│   ├── hooks/
│   └── types/

---

## Calendario operativo y cumplimiento diario (requisito)

El sistema incluye un **calendario operativo** (`/agenda`) como centro del trabajo diario y `/mi-jornada` como
inicio del asesor.

- **Calendario personal por usuario**, tipo Google Calendar, con vistas **Día / Semana / Mes / Agenda**, botón
  **Hoy**, navegación anterior/siguiente, selección de fecha, creación al pulsar un espacio, **arrastrar para
  reprogramar** y panel/drawer para crear y editar. En móvil se usa una **agenda vertical por día**. Colores por
  tipo y estado.
- **Tipos de actividad**: **reunión** (reutiliza `Reunion`/`ReunionInduccion` y sus estados; no se duplica su
  lógica) y **pendiente/tarea genérica** (entidad nueva). El calendario tiene **únicamente** estos dos tipos
  (las llamadas de coordinación se retiraron por completo el 2026-06-25). Cada actividad distingue creador,
  asignado(s), colegio, fecha de creación, fecha programada y fecha real de cumplimiento.
- **Propiedad y aislamiento**: un asesor solo ve y gestiona sus actividades y sus colegios. La autorización se
  aplica **en servidor**. La **jefatura autorizada** puede seleccionar uno o varios asesores (checklist),
  superponer sus calendarios y **crear actividades para uno, varios o todos** los asesores. La asignación es
  **normalizada** (tabla de asignación, no IDs separados por comas); cuando una actividad se asigna a varias
  personas, **cada una tiene su propio estado** (completar para una no la completa para las demás) y las métricas
  se atribuyen individualmente.
- **Estados**: `PENDIENTE`, `CONFIRMADA` (reuniones), `REALIZADA`, `REPROGRAMADA`, `CANCELADA` y `VENCIDA`
  (derivado: una actividad pasada que sigue pendiente se muestra vencida). Reprogramar conserva la fecha anterior
  y **no** crea un evento adicional para las métricas.
- **Métrica de cumplimiento diario**: sin máximo. Cuentan **solo** reuniones marcadas como
  **realizadas** (cada una una vez; una reunión con varias inducciones cuenta una vez); atribución al asesor que
  la realizó; zona horaria **America/Lima**; una actividad registrada retroactivamente cuenta en su **fecha real**;
  los pendientes genéricos **no** cuentan. El **umbral mínimo es configurable** desde la interfaz e inicia en **4**:
  `realizadas ≥ umbral → Bueno`, `1..umbral-1 → En progreso`, `0 → Requiere atención`. Se conservan por separado
  los indicadores **programadas para hoy**, **agendadas hoy** y **realizadas hoy** (la calificación usa
  *realizadas hoy*).
- **Inicio del asesor (`/mi-jornada`)**: siguiente actividad, trabajo de hoy (reuniones, pendientes,
  realizadas), "requiere atención" (vencidas, sin confirmar, reportes pendientes, reprogramadas, soporte),
  progreso diario (realizadas hoy + estado) y acciones rápidas. No muestra estadísticas globales al asesor.
- **Metas diarias oficiales**: las únicas son **Reuniones agendadas** (mín. **4**/día) y **Revisiones a
  colegios** (mín. **15** colegios distintos/día). Una **revisión** es un registro EXPLÍCITO creado solo con la
  acción «Finalizar revisión» del diagnóstico (entidad `RevisionColegio`): **no** se cuenta por abrir el
  diagnóstico, guardar borrador, visitar la ficha, agendar/realizar una reunión ni por sugerencias
  automáticas. Si no hubo cambios se registra una revisión *sin cambios* (se conserva el último diagnóstico y
  no se crea una copia); si hubo cambios se finaliza un nuevo diagnóstico. Ambos resultados cuentan, una sola
  vez por colegio, asesor y día (America/Lima); el historial conserva todas las revisiones. La meta de
  *Revisiones a colegios* se calcula desde `RevisionColegio`, **nunca** desde reuniones.
