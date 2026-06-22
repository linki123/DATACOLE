import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { fieldControlClass } from "@/components/ui/FormField";
import { Pagination } from "@/components/ui/Pagination";
import { TicketsTable } from "@/components/tickets/TicketsTable";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import type { ListParamValue } from "@/lib/url";
import { getCatalogosTicket, listTickets } from "@/modules/tickets/services/ticket-service";
import type { TicketListFilters } from "@/modules/tickets/repositories/ticket-repository";
import type { EstadoTicket } from "@/modules/tickets/estados";

export const metadata: Metadata = { title: "Tickets | Sistema de Gestión de Colegios" };

const ESTADOS: EstadoTicket[] = ["ABIERTO", "ASIGNADO", "EN_PROGRESO", "RESUELTO", "CERRADO", "CANCELADO"];
const SLAS = ["EN_PLAZO", "PROXIMO_A_VENCER", "VENCIDO"] as const;

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v ?? "").trim();
}

export default async function TicketsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "tickets.ver")) return <AccessDenied />;

  const sp = await searchParams;
  const estadoRaw = one(sp.estado);
  const slaRaw = one(sp.sla);
  const filters: TicketListFilters = {
    search: one(sp.search) || undefined,
    estado: (ESTADOS as string[]).includes(estadoRaw) ? (estadoRaw as EstadoTicket) : undefined,
    prioridadId: one(sp.prioridadId) || undefined,
    categoriaId: one(sp.categoriaId) || undefined,
    sla: (SLAS as readonly string[]).includes(slaRaw) ? (slaRaw as TicketListFilters["sla"]) : undefined,
  };
  const page = Number.parseInt(one(sp.page) || "1", 10) || 1;

  const [result, catalogos] = await Promise.all([
    listTickets({ filters, pagination: { page } }),
    getCatalogosTicket(),
  ]);

  const params: Record<string, ListParamValue> = {
    search: filters.search,
    estado: filters.estado,
    prioridadId: filters.prioridadId,
    categoriaId: filters.categoriaId,
    sla: filters.sla,
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Tickets</h1>
        {hasPermission(user, "tickets.crear") ? (
          <Link href="/tickets/nuevo" className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">
            Nuevo ticket
          </Link>
        ) : null}
      </div>

      <form className="flex flex-wrap items-end gap-2" method="get">
        <label className="text-xs">Buscar<input name="search" defaultValue={filters.search ?? ""} placeholder="Asunto…" className={`${fieldControlClass} block w-44`} /></label>
        <label className="text-xs">Estado
          <select name="estado" defaultValue={filters.estado ?? ""} className={`${fieldControlClass} block w-36`}>
            <option value="">Todos</option>
            {ESTADOS.map((e) => <option key={e} value={e}>{e}</option>)}
          </select>
        </label>
        <label className="text-xs">Prioridad
          <select name="prioridadId" defaultValue={filters.prioridadId ?? ""} className={`${fieldControlClass} block w-36`}>
            <option value="">Todas</option>
            {catalogos.prioridades.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </label>
        <label className="text-xs">Categoría
          <select name="categoriaId" defaultValue={filters.categoriaId ?? ""} className={`${fieldControlClass} block w-36`}>
            <option value="">Todas</option>
            {catalogos.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </label>
        <label className="text-xs">SLA
          <select name="sla" defaultValue={filters.sla ?? ""} className={`${fieldControlClass} block w-36`}>
            <option value="">Todos</option>
            <option value="EN_PLAZO">En plazo</option>
            <option value="PROXIMO_A_VENCER">Por vencer</option>
            <option value="VENCIDO">Vencido</option>
          </select>
        </label>
        <button type="submit" className="rounded-md border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">Filtrar</button>
      </form>

      <TicketsTable items={result.items} />

      <Pagination
        basePath="/tickets"
        params={params}
        page={result.page}
        totalPages={result.totalPages}
        hasPrevious={result.hasPreviousPage}
        hasNext={result.hasNextPage}
        total={result.total}
      />
    </div>
  );
}
