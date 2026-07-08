import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BarChart3, ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Pagination } from "@/components/ui/Pagination";
import { fieldControlClass } from "@/components/ui/FormField";
import { buttonClasses } from "@/components/ui/Button";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getOpcionesUso, listUsoModulos, type UsoFiltros } from "@/modules/uso-modulos/services/uso-modulo-service";

export const metadata: Metadata = { title: "Uso de módulos | DATACOLE" };
const FUENTES = ["MANUAL", "EXCEL", "CSV", "INTEGRACION"];

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v ?? "").trim();
}

export default async function UsoModulosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "uso_modulos.ver")) return <AccessDenied />;
  const sp = await searchParams;

  const periodo = one(sp.periodo);
  const pm = /^(\d{4})-(\d{2})$/.exec(periodo);
  const filtros: UsoFiltros = {
    colegioId: one(sp.colegioId) || undefined, moduloId: one(sp.moduloId) || undefined, fuente: one(sp.fuente) || undefined,
    anio: pm ? Number(pm[1]) : undefined, mes: pm ? Number(pm[2]) : undefined, page: Number.parseInt(one(sp.page), 10) || 1,
  };
  const [res, opciones] = await Promise.all([listUsoModulos(filtros), getOpcionesUso()]);
  const params = { colegioId: filtros.colegioId, moduloId: filtros.moduloId, fuente: filtros.fuente, periodo: periodo || undefined };
  const puedeRegistrar = hasPermission(user, "uso_modulos.registrar");
  const puedeImportar = hasPermission(user, "uso_modulos.importar");
  const puedeConfig = hasPermission(user, "uso_modulos.configurar");
  const exportQs = new URLSearchParams(Object.entries(params).filter(([, v]) => v).map(([k, v]) => [k, String(v)])).toString();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={BarChart3} title="Uso de módulos" description="Uso real por colegio y periodo (registro manual o importación)."
        actions={
          <div className="flex flex-wrap gap-2">
            <a href={`/uso-modulos/export${exportQs ? `?${exportQs}` : ""}`} className={buttonClasses("ghost")}>Exportar CSV</a>
            {puedeImportar ? <Link href="/uso-modulos/importaciones" className={buttonClasses("ghost")}>Importaciones</Link> : null}
            {puedeConfig ? <Link href="/configuracion/uso-modulos" className={buttonClasses("ghost")}>Configuración</Link> : null}
            {puedeRegistrar ? <Link href="/uso-modulos/nuevo" className={buttonClasses("secondary")}>Registrar</Link> : null}
            {puedeImportar ? <Link href="/uso-modulos/importar" className={buttonClasses("primary")}>Importar</Link> : null}
          </div>
        } />

      <SectionCard title="Filtros">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <label className="text-xs">Colegio
            <select name="colegioId" defaultValue={filtros.colegioId ?? ""} className={`${fieldControlClass} mt-1 block w-44`}><option value="">Todos</option>{opciones.colegios.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
          </label>
          <label className="text-xs">Módulo
            <select name="moduloId" defaultValue={filtros.moduloId ?? ""} className={`${fieldControlClass} mt-1 block w-40`}><option value="">Todos</option>{opciones.modulos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select>
          </label>
          <label className="text-xs">Periodo<input name="periodo" type="month" defaultValue={periodo} className={`${fieldControlClass} mt-1 block w-40`} /></label>
          <label className="text-xs">Fuente
            <select name="fuente" defaultValue={filtros.fuente ?? ""} className={`${fieldControlClass} mt-1 block w-36`}><option value="">Todas</option>{FUENTES.map((f) => <option key={f} value={f}>{f}</option>)}</select>
          </label>
          <button type="submit" className={buttonClasses("secondary")}>Filtrar</button>
          <Link href="/uso-modulos" className="text-xs text-muted underline">Limpiar</Link>
        </form>
      </SectionCard>

      <SectionCard title={`Registros (${res.total})`}>
        {res.items.length === 0 ? (
          <EmptyState title="Sin registros de uso" description="No hay datos de uso para los filtros. Registra manualmente o importa un archivo." />
        ) : (
          <ul className="flex flex-col gap-2">
            {res.items.map((r) => (
              <li key={r.id} className="surface-card flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link href={`/uso-modulos/${r.id}`} className="truncate text-sm font-medium text-primary-700 underline-offset-2 hover:underline dark:text-primary-300">{r.colegioNombre} · {r.moduloNombre}</Link>
                  <p className="truncate text-xs text-muted">{r.anio}-{String(r.mes).padStart(2, "0")} · {r.cantidadUso} ops{r.porcentajeUso !== null ? ` · ${r.porcentajeUso}%` : ""} · {r.fuente.toLowerCase()}</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 text-xs">
                  {r.direccion === "sube" ? <ArrowUpRight className="size-4 text-emerald-600" aria-hidden /> : r.direccion === "baja" ? <ArrowDownRight className="size-4 text-red-600" aria-hidden /> : r.direccion === "sin_comparable" ? <span className="text-muted">Sin periodo comparable</span> : <Minus className="size-4 text-muted" aria-hidden />}
                  {r.variacion !== null ? <span className={r.variacion > 0 ? "text-emerald-700 dark:text-emerald-400" : r.variacion < 0 ? "text-red-700 dark:text-red-400" : "text-muted"}>{r.variacion > 0 ? "+" : ""}{r.variacion}%</span> : null}
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3"><Pagination basePath="/uso-modulos" params={params} page={res.page} totalPages={res.totalPages} hasPrevious={res.page > 1} hasNext={res.page < res.totalPages} total={res.total} /></div>
      </SectionCard>
    </div>
  );
}
