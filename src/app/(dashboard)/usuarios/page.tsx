import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { EmptyState } from "@/components/ui/EmptyState";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { listRoles } from "@/modules/rbac/repositories/role-repository";
import { listUsers } from "@/modules/usuarios/services/user-service";

export const metadata: Metadata = { title: "Usuarios | Sistema de Gestión de Colegios" };

type SearchParams = { search?: string; roleId?: string; status?: string; page?: string };

export default async function UsuariosPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "usuarios.ver")) return <AccessDenied />;

  const sp = await searchParams;
  const search = sp.search?.trim() || undefined;
  const roleId = sp.roleId || undefined;
  const status = sp.status ?? "";
  const isActive = status === "active" ? true : status === "inactive" ? false : undefined;

  const result = await listUsers({ filters: { search, roleId, isActive }, pagination: { page: sp.page } });
  const roles = hasPermission(user, "roles.ver") ? await listRoles() : [];
  const canCreate = hasPermission(user, "usuarios.crear");

  const buildHref = (page: number) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (roleId) params.set("roleId", roleId);
    if (status) params.set("status", status);
    if (page > 1) params.set("page", String(page));
    const qs = params.toString();
    return qs ? `/usuarios?${qs}` : "/usuarios";
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Usuarios</h1>
        {canCreate ? (
          <Link
            href="/usuarios/nuevo"
            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900"
          >
            Nuevo usuario
          </Link>
        ) : null}
      </div>

      <form method="get" className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="search" className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Buscar</label>
          <input
            id="search"
            name="search"
            defaultValue={search ?? ""}
            placeholder="usuario o nombre"
            className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
        </div>
        {roles.length > 0 ? (
          <div className="flex flex-col gap-1">
            <label htmlFor="roleId" className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Rol</label>
            <select id="roleId" name="roleId" defaultValue={roleId ?? ""} className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900">
              <option value="">Todos</option>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>{role.name}</option>
              ))}
            </select>
          </div>
        ) : null}
        <div className="flex flex-col gap-1">
          <label htmlFor="status" className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Estado</label>
          <select id="status" name="status" defaultValue={status} className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900">
            <option value="">Todos</option>
            <option value="active">Activos</option>
            <option value="inactive">Inactivos</option>
          </select>
        </div>
        <button type="submit" className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
          Filtrar
        </button>
      </form>

      {result.items.length === 0 ? (
        <EmptyState title="Sin usuarios" description="No hay usuarios que coincidan con el filtro." />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
              <tr>
                <th className="px-4 py-2">Usuario</th>
                <th className="px-4 py-2">Nombre</th>
                <th className="px-4 py-2">Rol</th>
                <th className="px-4 py-2">Estado</th>
                <th className="px-4 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((u) => (
                <tr key={u.id} className="border-b border-zinc-100 dark:border-zinc-800/60">
                  <td className="px-4 py-2 font-medium">{u.username}</td>
                  <td className="px-4 py-2">{u.name}</td>
                  <td className="px-4 py-2">{u.role.name}</td>
                  <td className="px-4 py-2">
                    <span className={u.isActive ? "text-green-600" : "text-zinc-500"}>
                      {u.isActive ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Link href={`/usuarios/${u.id}`} className="text-zinc-700 underline dark:text-zinc-300">
                      Gestionar
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between text-sm text-zinc-600 dark:text-zinc-400">
        <span>
          Página {result.page} de {Math.max(result.totalPages, 1)} · {result.total} usuario(s)
        </span>
        <div className="flex gap-2">
          {result.hasPreviousPage ? (
            <Link href={buildHref(result.page - 1)} className="rounded-md border border-zinc-300 px-3 py-1.5 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
              Anterior
            </Link>
          ) : null}
          {result.hasNextPage ? (
            <Link href={buildHref(result.page + 1)} className="rounded-md border border-zinc-300 px-3 py-1.5 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
              Siguiente
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
