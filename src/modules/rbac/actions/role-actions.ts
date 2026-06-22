"use server";

import { revalidatePath } from "next/cache";
import { failFromError } from "@/lib/action-helpers";
import { actualizarPermisosRol } from "@/modules/rbac/services/role-service";
import type { ActionResult } from "@/types";

export async function actualizarPermisosRolAction(
  _prev: ActionResult | undefined,
  fd: FormData,
): Promise<ActionResult> {
  const roleId = String(fd.get("roleId") ?? "");
  const permisos = fd.getAll("permisos").map((v) => String(v));
  try {
    await actualizarPermisosRol(roleId, permisos);
  } catch (error) {
    return failFromError(error);
  }
  revalidatePath("/configuracion/roles");
  return { ok: true, data: undefined };
}
