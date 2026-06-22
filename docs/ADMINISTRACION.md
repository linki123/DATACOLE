# Administración dinámica desde la interfaz

Toda la configuración operativa se administra **desde la aplicación**, sin editar PostgreSQL a mano
(pgAdmin, SQL manual) ni tocar tablas directamente. Los seeds solo aportan valores iniciales
idempotentes; los **códigos internos estables** (usados por la lógica) no se cambian desde la interfaz.

## Roles y permisos

- **Ruta**: `/configuracion/roles` — **Permiso**: `permisos.gestionar`.
- Lista los roles, muestra los permisos **agrupados por módulo** con descripción y búsqueda, y permite
  **marcar/retirar** permisos por rol y guardar. Solo modifica la relación `RolePermission`.
- **No** se inventan códigos: solo se asignan permisos **existentes** (definidos por el sistema).
- La autorización se evalúa **en el servidor en cada solicitud** (los permisos no viven en el JWT), por
  lo que los cambios aplican de inmediato en la siguiente solicitud autenticada.
- Toda modificación registra **auditoría** (actor, rol, permisos antes/después) dentro de una transacción.

### Protecciones

- No se puede retirar `configuracion.gestionar` (super administrador) de un rol si dejaría al sistema
  **sin ningún super administrador activo**.
- No se puede retirar `permisos.gestionar` si dejaría al sistema **sin nadie que administre permisos**
  (evita el auto-bloqueo).
- Los roles de sistema (Jefe de Sistemas/Soporte/Administrativo) pueden ajustarse, pero las protecciones
  anteriores siguen vigentes. Los **códigos estables** de roles y permisos no se modifican desde la UI.

## Catálogos administrables (Configuración)

Disponibles bajo `/configuracion/*` (permiso `configuracion.gestionar`, salvo Roles que usa
`permisos.gestionar`):

- **Diagnóstico**: módulos, criterios, escala de calificaciones, rangos de salud.
- **Recuperación**: inducciones (con tareas plantilla) y estados de tarea.
- **Estados de colegio**.
- **Tickets**: categorías, prioridades, políticas SLA.
- **CRM**: tipos de contacto, modalidades de reunión.
- **Alertas**: reglas de alerta por tipo.
- **Asesores**: umbral del semáforo de carga.
- **Roles y permisos**.

Los cambios de **plantilla** (inducciones/tareas) afectan a **planes futuros**; los planes existentes
conservan sus snapshots. Desactivar una plantilla impide su uso en colegios nuevos, sin eliminar
instancias históricas ya incorporadas.

## Datos de prueba

- Para desarrollo/QA, crear un administrador con `npm run create:admin` apuntando a una base de
  **desarrollo/pruebas** (nunca producción).
- Para E2E, usar la base dedicada `sistema_colegios_e2e` y las variables `E2E_ADMIN_USERNAME` /
  `E2E_ADMIN_PASSWORD`. Nunca se versionan credenciales reales.
- El seed (`npm run db:seed`) es **idempotente** y no crea credenciales reales.

## Revisión asistida con MCP

Ver `docs/MCP.md`: configuración del Playwright MCP (solo desarrollo), flujos críticos a comprobar y el
procedimiento de detección/corrección de errores.
