import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FileSpreadsheet } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Pagination } from "@/components/ui/Pagination";
import { fieldControlClass } from "@/components/ui/FormField";
import { buttonClasses } from "@/components/ui/Button";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { listImportaciones, type ImportacionFiltros } from "@/modules/uso-modulos/services/uso-modulo-service";

export const metadata: Metadata = { title: "Importaciones de uso | DATACOLE" };
const ESTADOS = ["BORRADOR", "VALIDADA", "PROCESANDO", "COMPLETADA", "COMPLETADA_CON_ERRORES", "FALLIDA", "CANCELADA"];

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v ?? "").trim();
}

export default async function ImportacionesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "uso_modulos.importar")) return <AccessDenied />;
  const sp = await searchParams;

  const periodo = one(sp.periodo);
  const pm = /^(\d{4})-(\d{2})$/.exec(periodo);
  const filtros: ImportacionFiltros = {
    anio: pm ? Number(pm[1]) : undefined, mes: pm ? Number(pm[2]) : undefined, estado: one(sp.estado) || undefined,
    tipoArchivo: one(sp.tipoArchivo) || undefined, modo: one(sp.modo) || undefined,
    conErrores: (one(sp.conErrores) === "si" || one(sp.conErrores) === "no" ? one(sp.conErrores) : undefined) as "si" | "no" | undefined,
    desde: one(sp.desde) || undefined, hasta: one(sp.hasta) || undefined, page: Number.parseInt(one(sp.page), 10) || 1,
  };
  const res = await listImportaciones(filtros);
  const params = { periodo: periodo || undefined, estado: filtros.estado, tipoArchivo: filtros.tipoArchivo, modo: filtros.modo, conErrores: filtros.conErrores, desde: filtros.desde, hasta: filtros.hasta };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={FileSpreadsheet} title="Historial de importaciones" description="Lotes de carga de uso de módulos."
        actions={<Link href="/uso-modulos/importar" className={buttonClasses("primary")}>Nueva importación</Link>} />

      <SectionCard title="Filtros">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <label className="text-xs">Periodo<input name="periodo" type="month" defaultValue={periodo} className={`${fieldControlClass} mt-1 block w-40`} /></label>
          <label className="text-xs">Estado<select name="estado" defaultValue={filtros.estado ?? ""} className={`${fieldControlClass} mt-1 block w-52`}><option value="">Todos</option>{ESTADOS.map((e) => <option key={e} value={e}>{e.replace(/_/g, " ")}</option>)}</select></label>
          <label className="text-xs">Tipo<select name="tipoArchivo" defaultValue={filtros.tipoArchivo ?? ""} className={`${fieldControlClass} mt-1 block w-28`}><option value="">Todos</option><option value="xlsx">Excel</option><option value="csv">CSV</option></select></label>
          <label className="text-xs">Modo<select name="modo" defaultValue={filtros.modo ?? ""} className={`${fieldControlClass} mt-1 block w-36`}><option value="">Todos</option><option value="PARCIAL">Parcial</option><option value="TODO_O_NADA">Todo o nada</option></select></label>
          <label className="text-xs">Errores<select name="conErrores" defaultValue={filtros.conErrores ?? ""} className={`${fieldControlClass} mt-1 block w-32`}><option value="">Todos</option><option value="si">Con errores</option><option value="no">Sin errores</option></select></label>
          <button type="submit" className={buttonClasses("secondary")}>Filtrar</button>
          <Link href="/uso-modulos/importaciones" className="text-xs text-muted underline">Limpiar</Link>
        </form>
      </SectionCard>

      <SectionCard title={`Importaciones (${res.total})`}>
        {res.items.length === 0 ? (
          <EmptyState title="Sin importaciones" description="No hay lotes para los filtros seleccionados." />
        ) : (
          <ul className="flex flex-col gap-2">
            {res.items.map((l) => (
              <li key={l.id} className="surface-card flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link href={`/uso-modulos/importaciones/${l.id}`} className="truncate text-sm font-medium text-primary-700 underline-offset-2 hover:underline dark:text-primary-300">{l.archivoNombre}</Link>
                  <p className="truncate text-xs text-muted">{l.tipoArchivo} · {l.anio}-{String(l.mes).padStart(2, "0")} · {l.modo.replace(/_/g, " ").toLowerCase()} · {l.creadoPorNombre ?? "—"} · {l.createdAt.toLocaleDateString("es")}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2 text-xs">
                  <span className="rounded-full border border-app-border px-2 py-0.5">{l.estado.replace(/_/g, " ").toLowerCase()}</span>
                  <span className="text-emerald-700 dark:text-emerald-400">+{l.creados}</span>
                  <span className="text-primary-700 dark:text-primary-300">~{l.actualizados}</span>
                  {l.filasInvalidas > 0 ? <span className="text-red-700 dark:text-red-400">{l.filasInvalidas} err</span> : null}
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3"><Pagination basePath="/uso-modulos/importaciones" params={params} page={res.page} totalPages={res.totalPages} hasPrevious={res.page > 1} hasNext={res.page < res.totalPages} total={res.total} /></div>
      </SectionCard>
    </div>
  );
}
