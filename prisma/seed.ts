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
  { code: "COMERCIAL", name: "Comercial", description: "Acceso comercial", permissions: ["colegios.ver"] },
  { code: "ASESOR", name: "Asesor", description: "Asesor de colegios asignados", permissions: ["colegios.ver"] },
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

  console.log(
    `Seed completado: ${PERMISSIONS.length} permisos, ${ROLES.length} roles, ${ESTADOS_COLEGIO.length} estados.`,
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
