import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { Building2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { SectionCard } from "@/components/ui/SectionCard";
import { fieldControlClass } from "@/components/ui/FormField";
import { buttonClasses } from "@/components/ui/Button";
import { ColegiosTable } from "@/components/colegios/ColegiosTable";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { parseSort } from "@/lib/sort";
import { listActiveEstados } from "@/modules/configuracion/repositories/estado-repository";
import { listColegios } from "@/modules/colegios/services/colegio-service";
import { COLEGIO_SORT_FIELDS } from "@/modules/colegios/repositories/colegio-repository";

export const metadata: Metadata = { title: "Colegios | Sistema de Gestión de Colegios" };

type SearchParams = {
  search?: string;
  estadoId?: string;
  ciudad?: string;
  status?: string;
  page?: string;
  sort?: string;
  dir?: string;
};

export default async function ColegiosPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "colegios.ver")) return <AccessDenied />;

  const sp = await searchParams;
  const search = sp.search?.trim() || undefined;
  const estadoId = sp.estadoId || undefined;
  const ciudad = sp.ciudad?.trim() || undefined;
  const status = sp.status ?? "";
  const activo = status === "active" ? true : status === "inactive" ? false : undefined;
  const sort = parseSort(COLEGIO_SORT_FIELDS, sp.sort, sp.dir);

  const result = await listColegios({ filters: { search, estadoId, ciudad, activo }, pagination: { page: sp.page }, sort });
  const estados = await listActiveEstados();
  const canCreate = hasPermission(user, "colegios.crear");
  const canImport = hasPermission(user, "colegios.importar");
  const tableSort = sort ? { id: sort.field, desc: sort.dir === "desc" } : undefined;
  const paginationParams = {
    search,
    estadoId,
    ciudad,
    status: status || undefined,
    sort: sort?.field,
    dir: sort?.dir,
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={Building2}
        title="Colegios"
        description="Gestiona la cartera, asignaciones y progreso de cada institución."
        actions={
          <>
            {canImport ? <Link href="/colegios/importar" className={buttonClasses("secondary")}>Carga masiva</Link> : null}
            {canCreate ? <Link href="/colegios/nuevo" className={buttonClasses("primary")}>Nuevo colegio</Link> : null}
          </>
        }
      />

      <SectionCard title="Filtros" className="gap-3">
      <form method="get" className="flex flex-wrap items-end gap-3">
        {sort ? <input type="hidden" name="sort" value={sort.field} /> : null}
        {sort ? <input type="hidden" name="dir" value={sort.dir} /> : null}
        <div className="flex flex-col gap-1">
          <label htmlFor="search" className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Buscar (nombre)</label>
          <input id="search" name="search" defaultValue={search ?? ""} className={fieldControlClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="estadoId" className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Estado</label>
          <select id="estadoId" name="estadoId" defaultValue={estadoId ?? ""} className={fieldControlClass}>
            <option value="">Todos</option>
            {estados.map((e) => (
              <option key={e.id} value={e.id}>{e.nombre}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="ciudad" className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Ciudad</label>
          <input id="ciudad" name="ciudad" defaultValue={ciudad ?? ""} className={fieldControlClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="status" className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Activo</label>
          <select id="status" name="status" defaultValue={status} className={fieldControlClass}>
            <option value="">Todos</option>
            <option value="active">Activos</option>
            <option value="inactive">Inactivos</option>
          </select>
        </div>
        <button type="submit" className={buttonClasses("secondary")}>Filtrar</button>
      </form>
      </SectionCard>

      <ColegiosTable data={result.items} sort={tableSort} />

      <Pagination
        basePath="/colegios"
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
