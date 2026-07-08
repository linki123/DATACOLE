import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

// Seed idempotente: roles y permisos iniciales. NO crea usuarios ni credenciales
// reales (el primer administrador se crea por un flujo seguro en una fase posterior).
// Usa DATABASE_URL (la base de la aplicación), nunca la base sombra.
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL no está definida en el entorno.");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

type PermissionSeed = { code: string; description: string };

const PERMISSIONS: PermissionSeed[] = [
  { code: "usuarios.ver", description: "Ver usuarios" },
  { code: "usuarios.crear", description: "Crear usuarios" },
  { code: "usuarios.editar", description: "Editar usuarios" },
  { code: "usuarios.desactivar", description: "Desactivar usuarios" },
  { code: "roles.ver", description: "Ver roles" },
  { code: "roles.gestionar", description: "Gestionar roles" },
  { code: "permisos.gestionar", description: "Gestionar permisos" },
  { code: "colegios.ver", description: "Ver colegios" },
  { code: "colegios.crear", description: "Crear colegios" },
  { code: "colegios.editar", description: "Editar colegios" },
  { code: "colegios.desactivar", description: "Desactivar colegios" },
  { code: "colegios.importar", description: "Importar colegios de forma masiva (CSV/XLSX) y asignar su asesor" },
  { code: "asesores.ver", description: "Ver asesores" },
  { code: "asesores.gestionar", description: "Gestionar asesores" },
  { code: "asignaciones.gestionar", description: "Gestionar asignaciones de colegios" },
  { code: "auditoria.ver", description: "Ver auditoría" },
  { code: "configuracion.gestionar", description: "Gestionar configuración del sistema" },
  // Fase 4 — Diagnóstico
  { code: "diagnosticos.ver", description: "Ver diagnósticos" },
  { code: "diagnosticos.crear", description: "Crear diagnósticos (borrador)" },
  { code: "diagnosticos.editar", description: "Editar respuestas de un diagnóstico en borrador" },
  { code: "diagnosticos.finalizar", description: "Finalizar diagnósticos" },
  // Fase 5 — Recuperación / evidencias
  { code: "recuperacion.ver", description: "Ver planes de recuperación" },
  { code: "recuperacion.crear", description: "Crear planes de recuperación" },
  { code: "recuperacion.editar", description: "Editar planes, inducciones y tareas" },
  { code: "recuperacion.cerrar", description: "Cerrar o cancelar planes de recuperación" },
  // Fase 10+ : administración de la ESTRUCTURA de un plan (incorporar/quitar inducción,
  // crear/editar/quitar tareas, pesos y orden). Reservado a jefatura/administración; el ASESOR NO lo tiene.
  { code: "recuperacion.estructura", description: "Administrar la estructura de un plan (inducciones, tareas, pesos y orden)" },
  { code: "evidencias.gestionar", description: "Subir y eliminar evidencias" },
  // Fase 6 — CRM (contactos, reuniones, acuerdos)
  { code: "contactos.ver", description: "Ver contactos del colegio" },
  { code: "contactos.gestionar", description: "Crear, editar y eliminar contactos" },
  { code: "reuniones.ver", description: "Ver reuniones del colegio" },
  { code: "reuniones.gestionar", description: "Crear y gestionar reuniones y participantes" },
  { code: "acuerdos.ver", description: "Ver acuerdos" },
  { code: "acuerdos.gestionar", description: "Crear y gestionar acuerdos" },
  // Fase 8 — Alertas / notificaciones
  { code: "notificaciones.ver", description: "Ver y gestionar las propias notificaciones" },
  { code: "notificaciones.gestionar", description: "Administración global de notificaciones" },
  // Fase 9 — Dashboard
  { code: "dashboard.ver", description: "Ver el dashboard dentro del alcance permitido" },
  { code: "dashboard.global", description: "Ver indicadores con alcance global" },
  { code: "dashboard.ejecutivo.ver", description: "Ver el dashboard ejecutivo global (jefatura)" },
  // Fase 10 — Reportes
  { code: "reportes.exportar", description: "Generar y descargar reportes (PDF/XLSX) dentro del alcance permitido" },
  // Metas y reportes de cumplimiento
  { code: "metas.ver", description: "Ver metas y resultados dentro del alcance permitido" },
  { code: "metas.ver_global", description: "Ver metas y comparativos de todos los asesores" },
  { code: "metas.configurar", description: "Configurar metas (objetivos, rangos, periodicidad, alcance)" },
  { code: "metas.cerrar_periodo", description: "Consolidar/cerrar periodos de metas (snapshots)" },
  // Entregables (M18)
  { code: "entregables.ver", description: "Ver entregables (videos, manuales, guías)" },
  { code: "entregables.gestionar", description: "Crear, actualizar y eliminar entregables propios" },
  // M20 — Uso de módulos
  { code: "uso_modulos.ver", description: "Ver uso de módulos" },
  { code: "uso_modulos.registrar", description: "Registrar/actualizar uso de módulos" },
  { code: "uso_modulos.importar", description: "Importar uso de módulos (Excel/CSV)" },
  { code: "uso_modulos.configurar", description: "Configurar umbrales de uso de módulos" },
  { code: "uso_modulos.ver_global", description: "Ver uso de módulos de toda la cartera" },
  // Evolución automática del diagnóstico
  { code: "diagnosticos.ajustar", description: "Ajustar manualmente notas vigentes del diagnóstico (jefatura)" },
  { code: "diagnosticos.evolucion.configurar", description: "Configurar vínculos criterio↔inducción y reglas de evolución" },
  // Calendario operativo / agenda
  { code: "agenda.ver", description: "Ver el calendario propio (agenda operativa)" },
  { code: "agenda.ver_equipo", description: "Ver y superponer calendarios de varios asesores (jefatura)" },
  { code: "actividades.gestionar", description: "Crear, editar, reprogramar y cancelar actividades/pendientes del calendario" },
  { code: "actividades.asignar", description: "Asignar actividades del calendario a otros asesores (jefatura)" },
  { code: "cumplimiento.configurar", description: "Configurar el umbral diario de cumplimiento (reuniones realizadas)" },
];

const ALL = "ALL" as const;

type RoleSeed = {
  code: string;
  name: string;
  description: string;
  permissions: typeof ALL | string[];
};

// Catálogo mínimo y provisional de estados operativos del colegio (NO niveles de
// diagnóstico). Los nombres pueden editarse luego desde Configuración sin cambiar
// el code estable. Por eso el seed NO sobrescribe registros existentes (update: {}).
const ESTADOS_COLEGIO = [
  { code: "ACTIVO", nombre: "Activo", orden: 1 },
  { code: "SUSPENDIDO", nombre: "Suspendido", orden: 2 },
  { code: "INACTIVO", nombre: "Inactivo", orden: 3 },
];

const ROLES: RoleSeed[] = [
  { code: "JEFE_SISTEMAS", name: "Jefe de Sistemas", description: "Super administrador", permissions: ALL },
  { code: "JEFE_SOPORTE", name: "Jefe de Soporte", description: "Super administrador", permissions: ALL },
  { code: "JEFE_ADMIN", name: "Jefe Administrativo", description: "Super administrador", permissions: ALL },
  {
    code: "COMERCIAL",
    name: "Comercial",
    description: "Acceso comercial",
    permissions: [
      "colegios.ver",
      "diagnosticos.ver",
      "recuperacion.ver",
      // Matriz: registrar interacciones/contactos, crear reuniones y asentar acuerdos.
      "contactos.ver",
      "contactos.gestionar",
      "reuniones.ver",
      "reuniones.gestionar",
      "acuerdos.ver",
      "acuerdos.gestionar",
      // Fase 8/9: recibe notificaciones; dashboard con alcance global (ve listado global de colegios).
      "notificaciones.ver",
      "dashboard.ver",
      "dashboard.global",
      "dashboard.ejecutivo.ver",
      // Fase 10: exporta reportes (alcance global).
      "reportes.exportar",
      // Metas: ve comparativos globales (lectura).
      "metas.ver",
      "metas.ver_global",
      // M20 Uso de módulos: lectura global.
      "uso_modulos.ver",
      "uso_modulos.ver_global",
      // Calendario: ve su propio calendario (reuniones de las que es responsable).
      "agenda.ver",
    ],
  },
  {
    code: "ASESOR",
    name: "Asesor",
    description: "Asesor de colegios asignados",
    permissions: [
      "colegios.ver",
      "diagnosticos.ver",
      "diagnosticos.crear",
      "diagnosticos.editar",
      "diagnosticos.finalizar",
      "recuperacion.ver",
      // NO "recuperacion.crear": el plan se genera automáticamente al finalizar el diagnóstico.
      "recuperacion.editar",
      "recuperacion.cerrar",
      "evidencias.gestionar",
      // Matriz: minutas de reuniones y acuerdos de sus colegios; ve contactos en la Ficha 360.
      "contactos.ver",
      "reuniones.ver",
      "reuniones.gestionar",
      "acuerdos.ver",
      "acuerdos.gestionar",
      // Fase 8/9: recibe notificaciones; dashboard limitado a SUS colegios (sin alcance global).
      "notificaciones.ver",
      "dashboard.ver",
      // Fase 10: exporta reportes acotados a SUS colegios.
      "reportes.exportar",
      // Metas: ve sus propias metas y resultados (no global, no configura).
      "metas.ver",
      // Entregables: registra y mantiene los suyos.
      "entregables.ver",
      "entregables.gestionar",
      // M20 Uso de módulos: ve y registra el de SUS colegios.
      "uso_modulos.ver",
      "uso_modulos.registrar",
      // Calendario: ve su propio calendario y gestiona sus actividades/pendientes
      // (asignados solo a sí mismo; sin ver_equipo ni asignar a otros).
      "agenda.ver",
      "actividades.gestionar",
    ],
  },
];

// --- Catálogos CRM (Fase 6) ---
// Solo se siembran las MODALIDADES porque están definidas en los requisitos
// (medios de contacto). Los tipos de contacto NO se siembran (no enumerados):
// se crean desde Configuración. Idempotente y no destructivo (`update: {}`).
const MODALIDADES_REUNION = [
  { code: "WHATSAPP", nombre: "WhatsApp", requiereUbicacion: false, orden: 1 },
  { code: "LLAMADA", nombre: "Llamada", requiereUbicacion: false, orden: 2 },
  { code: "CORREO", nombre: "Correo", requiereUbicacion: false, orden: 3 },
  { code: "VIDEOLLAMADA", nombre: "Videollamada", requiereUbicacion: true, orden: 4 },
  { code: "PRESENCIAL", nombre: "Reunión presencial", requiereUbicacion: true, orden: 5 },
];

// --- Catálogo de prioridades (usado por los acuerdos de las reuniones) ---
const PRIORIDADES = [
  { code: "ALTA", nombre: "Alta", nivel: 3, orden: 1 },
  { code: "MEDIA", nombre: "Media", nivel: 2, orden: 2 },
  { code: "BAJA", nombre: "Baja", nivel: 1, orden: 3 },
];

// --- Reglas de alerta (Fase 8) ---
// Una por tipo (códigos estables). `update: {}` para no sobreescribir ajustes de la UI.
const REGLAS_ALERTA = [
  { tipo: "REUNION_PROXIMA", anticipacionHoras: 48, severidad: "INFO", orden: 6 },
  { tipo: "SEGUIMIENTO_VENCIDO", anticipacionHoras: null, severidad: "ADVERTENCIA", orden: 7 },
  { tipo: "ACUERDO_PROXIMO", anticipacionHoras: 24, severidad: "ADVERTENCIA", orden: 8 },
  { tipo: "ACUERDO_VENCIDO", anticipacionHoras: null, severidad: "CRITICA", orden: 9 },
  { tipo: "PLAN_ATRASADO", anticipacionHoras: null, severidad: "ADVERTENCIA", orden: 12 },
  // M20 Uso de módulos
  { tipo: "USO_BAJO", anticipacionHoras: null, severidad: "ADVERTENCIA", orden: 20 },
  { tipo: "USO_REDUCCION", anticipacionHoras: null, severidad: "ADVERTENCIA", orden: 21 },
] as const;

// --- Catálogos de diagnóstico (Fase 4) ---
// Idempotentes y NO destructivos: `update: {}` para no sobreescribir valores
// editados luego desde Configuración (Regla de Oro). No se siembran criterios
// (se crean desde la interfaz) ni inducciones (catálogo operativo vía interfaz).
const CALIFICACIONES = [
  { code: "AD", etiqueta: "AD", valor: 4, orden: 1 },
  { code: "A", etiqueta: "A", valor: 3, orden: 2 },
  { code: "B", etiqueta: "B", valor: 2, orden: 3 },
  { code: "C", etiqueta: "C", valor: 0, orden: 4 },
];

const MODULOS_DIAGNOSTICO = [
  { code: "FINANZAS", nombre: "Finanzas", orden: 1 },
  { code: "CALIFICACIONES", nombre: "Calificaciones", orden: 2 },
  { code: "ASISTENCIA", nombre: "Asistencia", orden: 3 },
  { code: "AULA_VIRTUAL", nombre: "Aula Virtual", orden: 4 },
  { code: "NOTIFICACIONES", nombre: "Notificaciones", orden: 5 },
  { code: "WEB", nombre: "Web", orden: 6 },
];

// Rangos continuos con dos decimales (sin huecos, cobertura exacta 0-100).
const RANGOS_SALUD = [
  { code: "EXCELENTE", nombre: "Excelente", min: "90.00", max: "100.00", orden: 1 },
  { code: "BUENO", nombre: "Bueno", min: "75.00", max: "89.99", orden: 2 },
  { code: "REGULAR", nombre: "Regular", min: "50.00", max: "74.99", orden: 3 },
  { code: "CRITICO", nombre: "Crítico", min: "0.00", max: "49.99", orden: 4 },
];

// Estados operativos de tarea (catálogo configurable, code estable).
const ESTADOS_TAREA = [
  { code: "PENDIENTE", nombre: "Pendiente", orden: 1 },
  { code: "EN_PROGRESO", nombre: "En progreso", orden: 2 },
  { code: "COMPLETADA", nombre: "Completada", orden: 3 },
];

// Metas iniciales (alcance rol ASESOR). `metricaCode` referencia el registro cerrado
// del módulo de metas. Idempotentes: el seed NO sobrescribe ajustes hechos desde la UI.
type MetaSeed = {
  code: string;
  nombre: string;
  periodicidad: "DIARIA" | "SEMANAL" | "MENSUAL";
  tipoMedicion: "CANTIDAD" | "RANGO" | "PORCENTAJE" | "CUMPLIMIENTO_BOOLEANO" | "ENTREGABLE" | "INDICADOR";
  unidad: string;
  metricaCode: string;
  valorMinimo?: number;
  valorObjetivo?: number;
  valorMaximo?: number;
  orden: number;
};
const METAS: MetaSeed[] = [
  // Metas diarias oficiales (las únicas obligatorias del día).
  { code: "REUNIONES_AGENDADAS", nombre: "Reuniones agendadas", periodicidad: "DIARIA", tipoMedicion: "CANTIDAD", unidad: "reuniones", metricaCode: "REUNIONES_AGENDADAS", valorObjetivo: 4, orden: 1 },
  { code: "REVISIONES_COLEGIOS_DIARIO", nombre: "Revisiones a colegios", periodicidad: "DIARIA", tipoMedicion: "CANTIDAD", unidad: "colegios", metricaCode: "REVISIONES_COLEGIOS_DIARIO", valorObjetivo: 15, orden: 2 },
  { code: "CUENTAS_ASESORADAS", nombre: "Cuentas asesoradas", periodicidad: "SEMANAL", tipoMedicion: "CANTIDAD", unidad: "colegios", metricaCode: "CUENTAS_ASESORADAS", valorObjetivo: 20, orden: 10 },
  { code: "VIDEOS_ENTREGADOS", nombre: "Videos tutoriales", periodicidad: "SEMANAL", tipoMedicion: "ENTREGABLE", unidad: "videos", metricaCode: "VIDEOS_ENTREGADOS", valorObjetivo: 2, orden: 11 },
  { code: "MANUALES_ENTREGADOS", nombre: "Manuales / guías", periodicidad: "SEMANAL", tipoMedicion: "ENTREGABLE", unidad: "manuales", metricaCode: "MANUALES_ENTREGADOS", valorObjetivo: 3, orden: 12 },
  { code: "CUENTAS_SIN_CONTACTO", nombre: "Cuentas sin contacto", periodicidad: "SEMANAL", tipoMedicion: "INDICADOR", unidad: "colegios", metricaCode: "CUENTAS_SIN_CONTACTO", orden: 13 },
  { code: "CUENTAS_CRITICAS", nombre: "Cuentas críticas", periodicidad: "MENSUAL", tipoMedicion: "INDICADOR", unidad: "colegios", metricaCode: "CUENTAS_CRITICAS", orden: 20 },
];

async function main() {
  for (const p of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: p.code },
      update: { description: p.description },
      create: p,
    });
  }

  for (const r of ROLES) {
    const role = await prisma.role.upsert({
      where: { name: r.name },
      update: { code: r.code, description: r.description, isSystem: true },
      create: { code: r.code, name: r.name, description: r.description, isSystem: true },
    });

    const codes = r.permissions === ALL ? PERMISSIONS.map((p) => p.code) : r.permissions;
    const permitidos = await prisma.permission.findMany({ where: { code: { in: codes } }, select: { id: true } });
    for (const permission of permitidos) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }
    // Poda: para los roles del sistema, la matriz declarada es autoritativa.
    // Elimina permisos que ya no correspondan (p. ej. tickets.cerrar retirado al ASESOR).
    await prisma.rolePermission.deleteMany({
      where: { roleId: role.id, permissionId: { notIn: permitidos.map((p) => p.id) } },
    });
  }

  for (const e of ESTADOS_COLEGIO) {
    await prisma.estadoColegio.upsert({
      where: { code: e.code },
      update: {}, // no sobrescribe nombre/descripcion editados desde Configuración
      create: { code: e.code, nombre: e.nombre, orden: e.orden },
    });
  }

  for (const c of CALIFICACIONES) {
    await prisma.calificacion.upsert({
      where: { code: c.code },
      update: {}, // no sobrescribe valores editados desde Configuración
      create: { code: c.code, etiqueta: c.etiqueta, valor: c.valor, orden: c.orden },
    });
  }

  for (const m of MODULOS_DIAGNOSTICO) {
    await prisma.moduloDiagnostico.upsert({
      where: { code: m.code },
      update: {},
      create: { code: m.code, nombre: m.nombre, orden: m.orden },
    });
  }

  for (const r of RANGOS_SALUD) {
    await prisma.rangoSalud.upsert({
      where: { code: r.code },
      update: {},
      create: { code: r.code, nombre: r.nombre, minPorcentaje: r.min, maxPorcentaje: r.max, orden: r.orden },
    });
  }

  for (const e of ESTADOS_TAREA) {
    await prisma.estadoTarea.upsert({
      where: { code: e.code },
      update: {},
      create: { code: e.code, nombre: e.nombre, orden: e.orden },
    });
  }

  for (const m of MODALIDADES_REUNION) {
    await prisma.modalidadReunion.upsert({
      where: { code: m.code },
      update: {}, // no sobrescribe nombre/flags editados desde Configuración
      create: { code: m.code, nombre: m.nombre, requiereUbicacion: m.requiereUbicacion, orden: m.orden },
    });
  }

  for (const p of PRIORIDADES) {
    await prisma.prioridad.upsert({ where: { code: p.code }, update: {}, create: p });
  }

  for (const r of REGLAS_ALERTA) {
    await prisma.reglaAlerta.upsert({
      where: { tipo: r.tipo },
      update: {}, // no sobreescribe parámetros ajustados desde Configuración
      create: { tipo: r.tipo, anticipacionHoras: r.anticipacionHoras, severidad: r.severidad, orden: r.orden },
    });
  }

  // Fase 10 — configuración del semáforo (code estable; no sobrescribe ajustes de la UI).
  await prisma.configuracionSemaforo.upsert({
    where: { code: "ASESOR_CARGA_DEFAULT" },
    update: {},
    create: { code: "ASESOR_CARGA_DEFAULT", umbralProximoPorcentaje: 90 },
  });

  // M20 — configuración de uso de módulos (idempotente; no sobrescribe ajustes de la UI).
  await prisma.configuracionUsoModulo.upsert({ where: { code: "DEFAULT" }, update: {}, create: { code: "DEFAULT" } });

  // Calendario — umbral diario de cumplimiento (inicia en 4; editable desde la UI, no se sobrescribe).
  await prisma.configuracionCumplimiento.upsert({ where: { code: "DEFAULT" }, update: {}, create: { code: "DEFAULT", umbralDiario: 4 } });

  // Metas iniciales (idempotentes; `update: {}` para no sobrescribir ajustes de la UI).
  for (const m of METAS) {
    await prisma.meta.upsert({
      where: { code: m.code },
      update: {},
      create: {
        code: m.code,
        nombre: m.nombre,
        periodicidad: m.periodicidad,
        tipoMedicion: m.tipoMedicion,
        unidad: m.unidad,
        metricaCode: m.metricaCode,
        valorMinimo: m.valorMinimo ?? null,
        valorObjetivo: m.valorObjetivo ?? null,
        valorMaximo: m.valorMaximo ?? null,
        alcance: "ROL",
        rolCode: "ASESOR",
        orden: m.orden,
        activa: true,
      },
    });
  }

  console.log(
    `Seed completado: ${PERMISSIONS.length} permisos, ${ROLES.length} roles, ${ESTADOS_COLEGIO.length} estados de colegio, ` +
      `${CALIFICACIONES.length} calificaciones, ${MODULOS_DIAGNOSTICO.length} módulos, ${RANGOS_SALUD.length} rangos, ${ESTADOS_TAREA.length} estados de tarea, ` +
      `${MODALIDADES_REUNION.length} modalidades, ${PRIORIDADES.length} prioridades, ${REGLAS_ALERTA.length} reglas de alerta, ${METAS.length} metas.`,
  );
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
