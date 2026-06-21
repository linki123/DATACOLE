import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { EmptyState } from "@/components/ui/EmptyState";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { listActiveEstados } from "@/modules/configuracion/repositories/estado-repository";
import { listColegios } from "@/modules/colegios/services/colegio-service";

export const metadata: Metadata = { title: "Colegios | Sistema de Gestión de Colegios" };

type SearchParams = { search?: string; estadoId?: string; ciudad?: string; status?: string; page?: string };

export default async function ColegiosPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "colegios.ver")) return <AccessDenied />;

  const sp = await searchParams;
  const search = sp.search?.trim() || undefined;
  const estadoId = sp.estadoId || undefined;
  const ciudad = sp.ciudad?.trim() || undefined;
  const status = sp.status ?? "";
  const activo = status === "active" ? true : status === "inactive" ? false : undefined;

  const result = await listColegios({ filters: { search, estadoId, ciudad, activo }, pagination: { page: sp.page } });
  const estados = await listActiveEstados();
  const canCreate = hasPermission(user, "colegios.crear");

  const buildHref = (page: number) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (estadoId) params.set("estadoId", estadoId);
    if (ciudad) params.set("ciudad", ciudad);
    if (status) params.set("status", status);
    if (page > 1) params.set("page", String(page));
    const qs = params.toString();
    return qs ? `/colegios?${qs}` : "/colegios";
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Colegios</h1>
        {canCreate ? (
          <Link href="/colegios/nuevo" className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900">
            Nuevo colegio
          </Link>
        ) : null}
      </div>

      <form method="get" className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="search" className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Buscar (nombre)</label>
          <input id="search" name="search" defaultValue={search ?? ""} className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900" />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="estadoId" className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Estado</label>
          <select id="estadoId" name="estadoId" defaultValue={estadoId ?? ""} className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900">
            <option value="">Todos</option>
            {estados.map((e) => (
              <option key={e.id} value={e.id}>{e.nombre}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="ciudad" className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Ciudad</label>
          <input id="ciudad" name="ciudad" defaultValue={ciudad ?? ""} className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900" />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="status" className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Activo</label>
          <select id="status" name="status" defaultValue={status} className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900">
            <option value="">Todos</option>
            <option value="active">Activos</option>
            <option value="inactive">Inactivos</option>
          </select>
        </div>
        <button type="submit" className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">Filtrar</button>
      </form>

      {result.items.length === 0 ? (
        <EmptyState title="Sin colegios" description="No hay colegios que coincidan con el filtro." />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
              <tr>
                <th className="px-4 py-2">Nombre</th>
                <th className="px-4 py-2">Estado</th>
                <th className="px-4 py-2">Ciudad</th>
                <th className="px-4 py-2">Activo</th>
                <th className="px-4 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((c) => (
                <tr key={c.id} className="border-b border-zinc-100 dark:border-zinc-800/60">
                  <td className="px-4 py-2 font-medium">{c.nombre}</td>
                  <td className="px-4 py-2">{c.estado?.nombre ?? "—"}</td>
                  <td className="px-4 py-2">{c.ciudad ?? "—"}</td>
                  <td className="px-4 py-2">
                    <span className={c.activo ? "text-green-600" : "text-zinc-500"}>{c.activo ? "Activo" : "Inactivo"}</span>
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Link href={`/colegios/${c.id}`} className="text-zinc-700 underline dark:text-zinc-300">Gestionar</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between text-sm text-zinc-600 dark:text-zinc-400">
        <span>Página {result.page} de {Math.max(result.totalPages, 1)} · {result.total} colegio(s)</span>
        <div className="flex gap-2">
          {result.hasPreviousPage ? (
            <Link href={buildHref(result.page - 1)} className="rounded-md border border-zinc-300 px-3 py-1.5 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">Anterior</Link>
          ) : null}
          {result.hasNextPage ? (
            <Link href={buildHref(result.page + 1)} className="rounded-md border border-zinc-300 px-3 py-1.5 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">Siguiente</Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
