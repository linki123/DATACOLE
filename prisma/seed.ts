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
  // Fase 7 — Tickets / SLA
  { code: "tickets.ver", description: "Ver tickets" },
  { code: "tickets.crear", description: "Crear tickets" },
  { code: "tickets.gestionar", description: "Operación de tickets: tomar (autoasignación), iniciar, comentar, resolver y adjuntar" },
  { code: "tickets.asignar", description: "Asignar, reasignar y retirar el responsable de un ticket (jefatura)" },
  { code: "tickets.cerrar", description: "Cerrar, cancelar y reabrir tickets (jefatura)" },
  // Fase 8 — Alertas / notificaciones
  { code: "notificaciones.ver", description: "Ver y gestionar las propias notificaciones" },
  { code: "notificaciones.gestionar", description: "Administración global de notificaciones" },
  // Fase 9 — Dashboard
  { code: "dashboard.ver", description: "Ver el dashboard dentro del alcance permitido" },
  { code: "dashboard.global", description: "Ver indicadores con alcance global" },
  // Fase 10 — Reportes
  { code: "reportes.exportar", description: "Generar y descargar reportes (PDF/XLSX) dentro del alcance permitido" },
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
      // Fase 10: exporta reportes (alcance global).
      "reportes.exportar",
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
      // Matriz: crear tickets de acuerdos y operarlos (tomar/iniciar/comentar/resolver).
      // NO incluye tickets.asignar (asignar a otros) ni tickets.cerrar (cierre/reapertura/cancelación): son de jefatura.
      "tickets.ver",
      "tickets.crear",
      "tickets.gestionar",
      // Fase 8/9: recibe notificaciones; dashboard limitado a SUS colegios (sin alcance global).
      "notificaciones.ver",
      "dashboard.ver",
      // Fase 10: exporta reportes acotados a SUS colegios.
      "reportes.exportar",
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

// --- Catálogos de tickets (Fase 7) ---
// Prioridades y categorías mínimas (se desprenden del requisito: los tickets exigen
// categoría/prioridad). Política SLA general de 24h (definida en los requisitos).
const PRIORIDADES = [
  { code: "ALTA", nombre: "Alta", nivel: 3, orden: 1 },
  { code: "MEDIA", nombre: "Media", nivel: 2, orden: 2 },
  { code: "BAJA", nombre: "Baja", nivel: 1, orden: 3 },
];
const CATEGORIAS_TICKET = [
  { code: "ACUERDO", nombre: "Acuerdo", orden: 1 },
  { code: "SOPORTE", nombre: "Soporte", orden: 2 },
];
// Política general (sin categoría/prioridad específicas) = aplica por defecto. 24h, "por vencer" 4h.
const SLA_POLICIES = [{ code: "DEFAULT_24H", nombre: "SLA general 24 horas", resolucionHoras: 24, proximoAVencerHoras: 4, orden: 100 }];

// --- Reglas de alerta (Fase 8) ---
// Una por tipo (códigos estables). `update: {}` para no sobreescribir ajustes de la UI.
const REGLAS_ALERTA = [
  { tipo: "TICKET_PRIMERA_RESPUESTA_PROXIMA", anticipacionHoras: 4, severidad: "ADVERTENCIA", orden: 1 },
  { tipo: "TICKET_PRIMERA_RESPUESTA_VENCIDA", anticipacionHoras: null, severidad: "CRITICA", orden: 2 },
  { tipo: "TICKET_RESOLUCION_PROXIMA", anticipacionHoras: 4, severidad: "ADVERTENCIA", orden: 3 },
  { tipo: "TICKET_RESOLUCION_VENCIDA", anticipacionHoras: null, severidad: "CRITICA", orden: 4 },
  { tipo: "TICKET_SIN_RESPONSABLE", anticipacionHoras: null, severidad: "ADVERTENCIA", orden: 5 },
  { tipo: "REUNION_PROXIMA", anticipacionHoras: 48, severidad: "INFO", orden: 6 },
  { tipo: "SEGUIMIENTO_VENCIDO", anticipacionHoras: null, severidad: "ADVERTENCIA", orden: 7 },
  { tipo: "ACUERDO_PROXIMO", anticipacionHoras: 24, severidad: "ADVERTENCIA", orden: 8 },
  { tipo: "ACUERDO_VENCIDO", anticipacionHoras: null, severidad: "CRITICA", orden: 9 },
  { tipo: "TAREA_PROXIMA", anticipacionHoras: 48, severidad: "INFO", orden: 10 },
  { tipo: "TAREA_VENCIDA", anticipacionHoras: null, severidad: "ADVERTENCIA", orden: 11 },
  { tipo: "PLAN_ATRASADO", anticipacionHoras: null, severidad: "ADVERTENCIA", orden: 12 },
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
  for (const c of CATEGORIAS_TICKET) {
    await prisma.categoriaTicket.upsert({ where: { code: c.code }, update: {}, create: c });
  }
  for (const s of SLA_POLICIES) {
    await prisma.slaPolicy.upsert({
      where: { code: s.code },
      update: {},
      create: { code: s.code, nombre: s.nombre, resolucionHoras: s.resolucionHoras, proximoAVencerHoras: s.proximoAVencerHoras, orden: s.orden },
    });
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

  console.log(
    `Seed completado: ${PERMISSIONS.length} permisos, ${ROLES.length} roles, ${ESTADOS_COLEGIO.length} estados de colegio, ` +
      `${CALIFICACIONES.length} calificaciones, ${MODULOS_DIAGNOSTICO.length} módulos, ${RANGOS_SALUD.length} rangos, ${ESTADOS_TAREA.length} estados de tarea, ` +
      `${MODALIDADES_REUNION.length} modalidades, ${PRIORIDADES.length} prioridades, ${CATEGORIAS_TICKET.length} categorías, ${SLA_POLICIES.length} política(s) SLA, ${REGLAS_ALERTA.length} reglas de alerta.`,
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
