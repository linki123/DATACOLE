import "dotenv/config";
import bcrypt from "bcrypt";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";

/**
 * Crea el primer usuario por un flujo seguro (sin contraseña fija en el código,
 * seed, migraciones, documentación ni archivos de entorno permanentes).
 *
 * Variables de entorno TRANSITORIAS aceptadas (únicas):
 *   ADMIN_USERNAME, ADMIN_PASSWORD, ADMIN_ROLE_CODE  [y opcional ADMIN_PROMOTE]
 *
 * Reglas:
 * - Normaliza el username con trim().toLowerCase().
 * - El nombre visible se DERIVA del username (p. ej. "alexis" -> "Alexis"); no se
 *   solicita ADMIN_NAME ni otros datos.
 * - El rol se busca por código estable (ADMIN_ROLE_CODE).
 * - Guarda únicamente el hash bcrypt de la contraseña.
 * - Si el username YA existe, el script se detiene SIN sobrescribirlo (ni su
 *   contraseña ni su rol). La promoción requiere ADMIN_PROMOTE=true explícito.
 */
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL no está definida.");
  process.exit(1);
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

function deriveDisplayName(username: string): string {
  return username.charAt(0).toUpperCase() + username.slice(1);
}

async function main() {
  const username = process.env.ADMIN_USERNAME?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const roleCode = process.env.ADMIN_ROLE_CODE?.trim();
  const promote = process.env.ADMIN_PROMOTE === "true";

  if (!username || !password || !roleCode) {
    console.error(
      "Define ADMIN_USERNAME, ADMIN_PASSWORD y ADMIN_ROLE_CODE en el entorno (transitorios, no en el repositorio).",
    );
    process.exit(1);
  }
  if (password.length < 12) {
    console.error("ADMIN_PASSWORD debe tener al menos 12 caracteres.");
    process.exit(1);
  }

  const role = await prisma.role.findUnique({ where: { code: roleCode } });
  if (!role) {
    console.error(`No existe un rol con code='${roleCode}'. Ejecuta primero el seed.`);
    process.exit(1);
  }

  const existing = await prisma.user.findUnique({ where: { username } });

  if (existing) {
    if (!promote) {
      console.error(
        `Ya existe un usuario '${username}'. El script se detiene SIN sobrescribirlo. ` +
          `Para promover/actualizar explícitamente, ejecútalo con ADMIN_PROMOTE=true.`,
      );
      process.exit(1);
    }
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.user.update({
      where: { username },
      data: { roleId: role.id, isActive: true, deletedAt: null, passwordHash },
    });
    console.log(`Usuario '${username}' promovido al rol '${role.name}' (${roleCode}).`);
  } else {
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.user.create({
      data: { username, name: deriveDisplayName(username), passwordHash, roleId: role.id, isActive: true },
    });
    console.log(`Usuario '${username}' creado con rol '${role.name}' (${roleCode}).`);
  }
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
