import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { fieldControlClass } from "@/components/ui/FormField";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getOpcionesFiltro } from "@/modules/dashboard/services/dashboard-service";
import { REPORTE_LABEL, REPORTE_TIPOS } from "@/modules/reportes/types";

export const metadata: Metadata = { title: "Reportes | Sistema de Gestión de Colegios" };

const FILTRO_KEYS = ["desde", "hasta", "colegioId", "asesorProfileId", "ciudad", "estadoColegioId", "estadoTicket"] as const;

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v ?? "").trim();
}

export default async function ReportesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "reportes.exportar")) return <AccessDenied />;

  const sp = await searchParams;
  const qs = new URLSearchParams();
  for (const k of FILTRO_KEYS) {
    const v = one(sp[k]);
    if (v) qs.set(k, v);
  }
  const query = qs.toString();
  const opciones = hasPermission(user, "dashboard.ver") ? await getOpcionesFiltro() : { global: false, asesores: [], ciudades: [], estados: [] };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Reportes</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Exporta en PDF o Excel respetando tus filtros y tu alcance ({opciones.global ? "global" : "tus colegios"}).
          </p>
        </div>
        <Link href="/dashboard" className="text-sm text-zinc-600 underline dark:text-zinc-400">Volver</Link>
      </div>

      <form className="flex flex-wrap items-end gap-2" method="get">
        <label className="text-xs">Desde<input name="desde" type="date" defaultValue={one(sp.desde)} className={`${fieldControlClass} block w-40`} /></label>
        <label className="text-xs">Hasta<input name="hasta" type="date" defaultValue={one(sp.hasta)} className={`${fieldControlClass} block w-40`} /></label>
        {opciones.global ? (
          <>
            <label className="text-xs">Asesor
              <select name="asesorProfileId" defaultValue={one(sp.asesorProfileId)} className={`${fieldControlClass} block w-44`}>
                <option value="">Todos</option>
                {opciones.asesores.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </select>
            </label>
            <label className="text-xs">Ciudad
              <select name="ciudad" defaultValue={one(sp.ciudad)} className={`${fieldControlClass} block w-40`}>
                <option value="">Todas</option>
                {opciones.ciudades.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label className="text-xs">Estado
              <select name="estadoColegioId" defaultValue={one(sp.estadoColegioId)} className={`${fieldControlClass} block w-40`}>
                <option value="">Todos</option>
                {opciones.estados.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
              </select>
            </label>
          </>
        ) : null}
        <button type="submit" className="rounded-md border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">Aplicar filtros</button>
      </form>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {REPORTE_TIPOS.map((tipo) => (
          <li key={tipo} className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
            <h2 className="text-base font-semibold">{REPORTE_LABEL[tipo]}</h2>
            <div className="flex gap-2">
              <a
                href={`/api/reportes/${tipo}?format=pdf${query ? `&${query}` : ""}`}
                className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
                target="_blank"
                rel="noopener"
              >
                PDF
              </a>
              <a
                href={`/api/reportes/${tipo}?format=xlsx${query ? `&${query}` : ""}`}
                className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
                target="_blank"
                rel="noopener"
              >
                Excel
              </a>
            </div>
          </li>
        ))}
      </ul>
      <p className="text-xs text-zinc-500">
        Las exportaciones se limitan a un máximo de filas configurable; si se excede, reduce el rango de
        filtros. Los archivos se generan en el momento (no se almacenan en el servidor).
      </p>
    </div>
  );
}
