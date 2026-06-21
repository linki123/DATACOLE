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
  { code: "evidencias.gestionar", description: "Subir y eliminar evidencias" },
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
    permissions: ["colegios.ver", "diagnosticos.ver", "recuperacion.ver"],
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
      "recuperacion.crear",
      "recuperacion.editar",
      "recuperacion.cerrar",
      "evidencias.gestionar",
    ],
  },
];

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
    for (const code of codes) {
      const permission = await prisma.permission.findUnique({ where: { code } });
      if (!permission) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }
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

  console.log(
    `Seed completado: ${PERMISSIONS.length} permisos, ${ROLES.length} roles, ${ESTADOS_COLEGIO.length} estados de colegio, ` +
      `${CALIFICACIONES.length} calificaciones, ${MODULOS_DIAGNOSTICO.length} módulos, ${RANGOS_SALUD.length} rangos, ${ESTADOS_TAREA.length} estados de tarea.`,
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
