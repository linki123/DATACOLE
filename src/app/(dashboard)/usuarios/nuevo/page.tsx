import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { CreateUserForm } from "@/components/usuarios/CreateUserForm";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { listRoles } from "@/modules/rbac/repositories/role-repository";

export const metadata: Metadata = { title: "Nuevo usuario | Sistema de Gestión de Colegios" };

export default async function NuevoUsuarioPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "usuarios.crear") || !hasPermission(user, "roles.ver")) {
    return <AccessDenied />;
  }

  const roles = await listRoles();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Nuevo usuario</h1>
        <Link href="/usuarios" className="text-sm text-zinc-600 underline dark:text-zinc-400">
          Volver
        </Link>
      </div>
      <CreateUserForm roles={roles} />
    </div>
  );
}
