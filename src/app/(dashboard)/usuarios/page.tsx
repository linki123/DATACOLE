import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { Pagination } from "@/components/ui/Pagination";
import { fieldControlClass } from "@/components/ui/FormField";
import { UsuariosTable } from "@/components/usuarios/UsuariosTable";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { parseSort } from "@/lib/sort";
import { listRoles } from "@/modules/rbac/repositories/role-repository";
import { listUsers } from "@/modules/usuarios/services/user-service";
import { USER_SORT_FIELDS } from "@/modules/usuarios/repositories/user-repository";

export const metadata: Metadata = { title: "Usuarios | Sistema de Gestión de Colegios" };

type SearchParams = { search?: string; roleId?: string; status?: string; page?: string; sort?: string; dir?: string };

export default async function UsuariosPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "usuarios.ver")) return <AccessDenied />;

  const sp = await searchParams;
  const search = sp.search?.trim() || undefined;
  const roleId = sp.roleId || undefined;
  const status = sp.status ?? "";
  const isActive = status === "active" ? true : status === "inactive" ? false : undefined;
  const sort = parseSort(USER_SORT_FIELDS, sp.sort, sp.dir);

  const result = await listUsers({ filters: { search, roleId, isActive }, pagination: { page: sp.page }, sort });
  const roles = hasPermission(user, "roles.ver") ? await listRoles() : [];
  const canCreate = hasPermission(user, "usuarios.crear");
  const tableSort = sort ? { id: sort.field, desc: sort.dir === "desc" } : undefined;
  const paginationParams = { search, roleId, status: status || undefined, sort: sort?.field, dir: sort?.dir };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Usuarios</h1>
        {canCreate ? (
          <Link href="/usuarios/nuevo" className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900">
            Nuevo usuario
          </Link>
        ) : null}
      </div>

      <form method="get" className="flex flex-wrap items-end gap-3">
        {/* Conserva el orden al cambiar filtros; vuelve a la página 1 (sin input page). */}
        {sort ? <input type="hidden" name="sort" value={sort.field} /> : null}
        {sort ? <input type="hidden" name="dir" value={sort.dir} /> : null}
        <div className="flex flex-col gap-1">
          <label htmlFor="search" className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Buscar</label>
          <input id="search" name="search" defaultValue={search ?? ""} placeholder="usuario o nombre" className={fieldControlClass} />
        </div>
        {roles.length > 0 ? (
          <div className="flex flex-col gap-1">
            <label htmlFor="roleId" className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Rol</label>
            <select id="roleId" name="roleId" defaultValue={roleId ?? ""} className={fieldControlClass}>
              <option value="">Todos</option>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>{role.name}</option>
              ))}
            </select>
          </div>
        ) : null}
        <div className="flex flex-col gap-1">
          <label htmlFor="status" className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Estado</label>
          <select id="status" name="status" defaultValue={status} className={fieldControlClass}>
            <option value="">Todos</option>
            <option value="active">Activos</option>
            <option value="inactive">Inactivos</option>
          </select>
        </div>
        <button type="submit" className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">Filtrar</button>
      </form>

      <UsuariosTable data={result.items} sort={tableSort} />

      <Pagination
        basePath="/usuarios"
        params={paginationParams}
        page={result.page}
        totalPages={result.totalPages}
        hasPrevious={result.hasPreviousPage}
        hasNext={result.hasNextPage}
        total={result.total}
      />
    </div>
  );
}
