import bcrypt from "bcrypt";
import { findByUsernameForAuth } from "@/modules/usuarios/repositories/user-repository";

export type VerifiedUser = {
  id: string;
  username: string;
  name: string;
  roleId: string;
};

/**
 * Verifica credenciales: normaliza el username, busca el usuario, rechaza si
 * está inactivo o eliminado lógicamente y compara la contraseña con bcrypt.
 * Devuelve `null` ante cualquier fallo (sin revelar la causa). Aislada del
 * proveedor de Auth.js para poder probarla con facilidad.
 */
export async function verifyCredentials(
  usernameRaw: string,
  password: string,
): Promise<VerifiedUser | null> {
  const username = usernameRaw.trim().toLowerCase();
  if (!username || !password) {
    return null;
  }

  const user = await findByUsernameForAuth(username);
  if (!user || !user.isActive || user.deletedAt !== null) {
    return null;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return null;
  }

  return { id: user.id, username: user.username, name: user.name, roleId: user.roleId };
}
