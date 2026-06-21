import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { RoleAssignForm } from "@/components/usuarios/RoleAssignForm";
import { ResetPasswordForm } from "@/components/usuarios/ResetPasswordForm";
import { UserDataForm } from "@/components/usuarios/UserDataForm";
import { UserStatusActions } from "@/components/usuarios/UserStatusActions";
import { NotFoundError } from "@/lib/errors";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { listRoles } from "@/modules/rbac/repositories/role-repository";
import { getUserDetail } from "@/modules/usuarios/services/user-service";
import type { UserDetail } from "@/modules/usuarios/types";

export const metadata: Metadata = { title: "Gestión de usuario | Sistema de Gestión de Colegios" };

export default async function UsuarioDetallePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "usuarios.ver")) return <AccessDenied />;

  const { id } = await params;

  let detail: UserDetail;
  try {
    detail = await getUserDetail(id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const canEdit = hasPermission(user, "usuarios.editar");
  const canDeactivate = hasPermission(user, "usuarios.desactivar");
  const roles = canEdit && hasPermission(user, "roles.ver") ? await listRoles() : [];
  const isSelf = user.id === detail.id;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{detail.username}</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {detail.role.name} · {detail.isActive ? "Activo" : "Inactivo"}
          </p>
        </div>
        <Link href="/usuarios" className="text-sm text-zinc-600 underline dark:text-zinc-400">Volver</Link>
      </div>

      {canEdit ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Datos</h2>
          <UserDataForm id={detail.id} name={detail.name} email={detail.email} />
        </section>
      ) : null}

      {canEdit && roles.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Rol</h2>
          <RoleAssignForm id={detail.id} currentRoleCode={detail.role.code} roles={roles} />
        </section>
      ) : null}

      {canDeactivate ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Estado</h2>
          <UserStatusActions id={detail.id} isActive={detail.isActive} isSelf={isSelf} />
        </section>
      ) : null}

      {canEdit ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Contraseña</h2>
          {isSelf ? (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Para tu propia cuenta usa{" "}
              <Link href="/perfil/seguridad" className="underline">cambiar mi contraseña</Link>.
            </p>
          ) : (
            <ResetPasswordForm id={detail.id} />
          )}
        </section>
      ) : null}
    </div>
  );
}
