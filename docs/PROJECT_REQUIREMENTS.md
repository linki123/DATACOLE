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
CRM operativo + Sistema de recuperación + Mesa de acuerdos/tickets + Dashboard BI

El sistema debe permitir que un rol gerencial responda en menos de 3 minutos:
- Qué colegios están en estado crítico.
- Qué colegios funcionan correctamente.
- Qué asesor atiende a cada colegio.
- Qué módulos de software se usan poco en cada institución.
- Qué acuerdos de reuniones están pendientes.
- Qué tickets vencieron el día de hoy.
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

# Planes de Recuperación Automatizados
- Trigger: Cuando un colegio cae en estado "Crítico" o "Regular" tras un diagnóstico, el sistema exige o automatiza la apertura de un Plan de Recuperación.
- Contenido del Plan: Asesor responsable, Fecha de inicio, Fecha objetivo, Progreso ponderado de avance (%), y submódulos de Inducciones, Tareas y Evidencias requeridas para mitigar el Churn.

---

# Contactos y Reuniones
Cada interacción con el cliente debe ser registrada de forma estructurada:
- Campos: Colegio, Fecha, Persona contactada, Cargo de la persona, Medio utilizado (WhatsApp, Llamada, Correo, Videollamada, Reunión presencial), Resultado detallado de la interacción y Próxima acción comprometida con su respectivo responsable.

---

# Ticketera de Acuerdos y Reglas de SLA
- Cada minuta de reunión puede disparar compromisos operativos que se transforman en Tickets.
- Automatización del SLA: `fecha_limite` se calcula automáticamente en el backend como `fecha_creacion + 24 horas`.
- Ciclo de Vida Dinámico del SLA:
  * De 0 a 20 horas de creación: Estado "Pendiente".
  * De 20 a 24 horas de creación: Estado "Por vencer".
  * Más de 24 horas transcurridas sin cierre: Estado "Vencido".
- Regla de Cierre: Para transicionar un ticket a "Completado", el sistema obliga a registrar el usuario que cierra, la fecha/hora exacta, un comentario justificativo y una URL/archivo de Evidencia digital.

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