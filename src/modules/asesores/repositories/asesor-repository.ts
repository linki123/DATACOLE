import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";
import { ROLE_ASESOR } from "@/modules/rbac/constants";
import { MAX_COLEGIOS_DEFAULT } from "@/modules/asesores/schemas/asesor-schema";

export type AsesorProfileRef = { id: string; deletedAt: Date | null };

export type AsesorResumen = {
  id: string; // asesorProfileId
  maxColegios: number;
  userId: string;
  name: string;
  username: string;
  isActive: boolean;
};

export type ProfileConRol = {
  id: string;
  deletedAt: Date | null;
  maxColegios: number;
  user: {
    isActive: boolean;
    deletedAt: Date | null;
    role: { code: string | null };
  };
} | null;

/** Perfil por usuario SIN filtrar eliminados (para reactivar y evitar duplicados). */
export async function findByUserId(
  userId: string,
  db: DbClient = prisma,
): Promise<AsesorProfileRef | null> {
  return db.asesorProfile.findUnique({ where: { userId }, select: { id: true, deletedAt: true } });
}

/** Perfil ACTIVO (no eliminado) por usuario, para el aislamiento del rol ASESOR. */
export async function findActiveProfileByUserId(
  userId: string,
  db: DbClient = prisma,
): Promise<{ id: string } | null> {
  return db.asesorProfile.findFirst({ where: { userId, deletedAt: null }, select: { id: true } });
}

/** Datos del perfil + usuario + rol para validar una asignación. */
export async function findProfileConRol(profileId: string, db: DbClient = prisma): Promise<ProfileConRol> {
  return db.asesorProfile.findFirst({
    where: { id: profileId },
    select: {
      id: true,
      deletedAt: true,
      maxColegios: true,
      user: { select: { isActive: true, deletedAt: true, role: { select: { code: true } } } },
    },
  });
}

/** Asesor (perfil activo + usuario con rol ASESOR no eliminado) por id de perfil. */
export async function findAsesorById(profileId: string, db: DbClient = prisma): Promise<AsesorResumen | null> {
  const row = await db.asesorProfile.findFirst({
    where: { id: profileId, deletedAt: null, user: { deletedAt: null, role: { code: ROLE_ASESOR } } },
    select: {
      id: true,
      maxColegios: true,
      user: { select: { id: true, name: true, username: true, isActive: true } },
    },
  });
  if (!row) return null;
  return {
    id: row.id,
    maxColegios: row.maxColegios,
    userId: row.user.id,
    name: row.user.name,
    username: row.user.username,
    isActive: row.user.isActive,
  };
}

/** Lista de asesores (perfil activo + usuario con rol ASESOR no eliminado). */
export async function listAsesores(db: DbClient = prisma): Promise<AsesorResumen[]> {
  const rows = await db.asesorProfile.findMany({
    where: { deletedAt: null, user: { deletedAt: null, role: { code: ROLE_ASESOR } } },
    select: {
      id: true,
      maxColegios: true,
      user: { select: { id: true, name: true, username: true, isActive: true } },
    },
    orderBy: { user: { name: "asc" } },
  });
  return rows.map((r) => ({
    id: r.id,
    maxColegios: r.maxColegios,
    userId: r.user.id,
    name: r.user.name,
    username: r.user.username,
    isActive: r.user.isActive,
  }));
}

/**
 * Resuelve un asesor por username o correo (para la importación masiva). Devuelve el
 * usuario + su perfil (si existe) con datos de validez; la validación de negocio
 * (activo, rol, perfil, límite) la hace el servicio. `null` si no existe el usuario.
 */
export async function findAsesorParaImport(
  identificador: string,
  db: DbClient = prisma,
): Promise<{
  userId: string;
  name: string;
  username: string;
  isActive: boolean;
  userDeleted: boolean;
  roleCode: string | null;
  profileId: string | null;
  profileDeleted: boolean;
  maxColegios: number | null;
} | null> {
  const ident = identificador.trim();
  if (!ident) return null;
  const user = await db.user.findFirst({
    where: { OR: [{ username: ident }, { email: ident.toLowerCase() }] },
    select: {
      id: true,
      name: true,
      username: true,
      isActive: true,
      deletedAt: true,
      role: { select: { code: true } },
      asesorProfile: { select: { id: true, deletedAt: true, maxColegios: true } },
    },
  });
  if (!user) return null;
  return {
    userId: user.id,
    name: user.name,
    username: user.username,
    isActive: user.isActive,
    userDeleted: user.deletedAt !== null,
    roleCode: user.role.code,
    profileId: user.asesorProfile?.id ?? null,
    profileDeleted: user.asesorProfile != null && user.asesorProfile.deletedAt !== null,
    maxColegios: user.asesorProfile?.maxColegios ?? null,
  };
}

export async function createProfile(
  db: DbClient,
  userId: string,
  maxColegios: number = MAX_COLEGIOS_DEFAULT,
): Promise<void> {
  await db.asesorProfile.create({ data: { userId, maxColegios } });
}

/** Actualiza el límite de colegios asignables de un perfil de asesor. */
export async function updateMaxColegios(db: DbClient, id: string, maxColegios: number): Promise<void> {
  await db.asesorProfile.update({ where: { id }, data: { maxColegios } });
}

export async function reactivateProfile(db: DbClient, id: string): Promise<void> {
  await db.asesorProfile.update({ where: { id }, data: { deletedAt: null } });
}

export async function softDeleteProfile(db: DbClient, id: string): Promise<void> {
  await db.asesorProfile.update({ where: { id }, data: { deletedAt: new Date() } });
}

/** Asignaciones activas del perfil (para el límite y la carga). */
export async function countActiveAssignments(
  asesorProfileId: string,
  db: DbClient = prisma,
): Promise<number> {
  return db.asignacionColegio.count({
    where: { asesorProfileId, activo: true, deletedAt: null },
  });
}
