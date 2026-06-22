import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Activity, BarChart3, CalendarClock, ClipboardList, CircleCheck, TriangleAlert } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { EmptyState } from "@/components/ui/EmptyState";
import { Pagination } from "@/components/ui/Pagination";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProgressStatus } from "@/components/ui/ProgressStatus";
import { StatCard } from "@/components/ui/StatCard";
import { fieldControlClass } from "@/components/ui/FormField";
import { EstadoPlanBadge } from "@/components/recuperacion/PlanBadges";
import { InduccionEstadoBadge } from "@/components/recuperacion/InduccionEstadoBadge";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getMatrizFiltrosOpciones, getMatrizRecuperacion } from "@/modules/recuperacion/services/plan-service";
import { ESTADO_PLAN_LABEL, type EstadoPlan } from "@/modules/recuperacion/estados";
import type { AvanceFiltro, MatrizFila, MatrizFiltros, MatrizSortField } from "@/modules/recuperacion/types";

export const metadata: Metadata = { title: "Recuperación | Sistema de Gestión de Colegios" };

const ESTADOS_PLAN: EstadoPlan[] = ["ABIERTO", "EN_PROGRESO", "CERRADO", "CANCELADO"];
const AVANCES: { value: AvanceFiltro; label: string }[] = [
  { value: "sin_iniciar", label: "No iniciada" },
  { value: "en_progreso", label: "En progreso" },
  { value: "completada", label: "Completada" },
  { value: "vencida", label: "Vencida" },
];

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v ?? "").trim();
}
function parseFecha(v: string): Date | undefined {
  if (!v) return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function Celda({ fila, code }: { fila: MatrizFila; code: string }) {
  const celda = fila.celdas[code];
  if (!celda) return <span className="text-xs text-zinc-400 dark:text-zinc-600">No agregada</span>;
  // Cada celda enlaza directamente a la ficha de esa inducción dentro de su plan.
  return (
    <Link href={`/recuperacion/${fila.planId}?induccion=${celda.planInduccionId}`} className="inline-block hover:opacity-80">
      <InduccionEstadoBadge estado={celda.estado} progreso={celda.progreso} />
    </Link>
  );
}

export default async function RecuperacionMatrizPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "recuperacion.ver")) return <AccessDenied />;

  const sp = await searchParams;
  const estadoPlanRaw = one(sp.estadoPlan);
  const avanceRaw = one(sp.avance);
  const filtros: MatrizFiltros = {
    q: one(sp.q) || undefined,
    colegioId: one(sp.colegioId) || undefined,
    asesorProfileId: one(sp.asesorProfileId) || undefined,
    estadoPlan: ESTADOS_PLAN.includes(estadoPlanRaw as EstadoPlan) ? (estadoPlanRaw as EstadoPlan) : undefined,
    avance: AVANCES.some((a) => a.value === avanceRaw) ? (avanceRaw as AvanceFiltro) : undefined,
    induccionId: one(sp.induccionId) || undefined,
    atrasados: one(sp.atrasados) === "1",
    hastaProxima: parseFecha(one(sp.hastaProxima)),
  };
  const sortField: MatrizSortField = one(sp.sort) === "progreso" ? "progreso" : "colegio";
  const dir: "asc" | "desc" = one(sp.dir) === "desc" ? "desc" : "asc";

  const [{ columnas, pagina, resumen }, opciones] = await Promise.all([
    getMatrizRecuperacion({ filtros, sort: { field: sortField, dir }, pagination: { page: one(sp.page) || 1 } }),
    getMatrizFiltrosOpciones(),
  ]);

  const params = {
    q: filtros.q, colegioId: filtros.colegioId, asesorProfileId: filtros.asesorProfileId,
    estadoPlan: filtros.estadoPlan, avance: filtros.avance, induccionId: filtros.induccionId,
    atrasados: filtros.atrasados ? "1" : undefined, hastaProxima: one(sp.hastaProxima) || undefined,
    sort: sortField, dir,
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={ClipboardList}
        title="Recuperación"
        description="Matriz de seguimiento de inducciones por colegio."
        actions={<Link href="/dashboard" className="text-sm text-zinc-600 underline dark:text-zinc-400">Volver</Link>}
      />

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Planes activos" value={resumen.planesActivos} icon={Activity} tono="azul" />
        <StatCard label="Planes atrasados" value={resumen.planesAtrasados} icon={TriangleAlert} tono="rojo" />
        <StatCard label="Inducciones completadas" value={resumen.induccionesCompletadas} icon={CircleCheck} tono="verde" />
        <StatCard label="Tareas vencidas" value={resumen.tareasVencidas} icon={CalendarClock} tono="rojo" />
        <StatCard label="Progreso promedio" value={`${resumen.progresoPromedio.toFixed(0)}%`} icon={BarChart3} tono="ambar" />
      </section>

      <form className="flex flex-wrap items-end gap-2" method="get">
        <label className="text-xs">Buscar colegio<input name="q" defaultValue={filtros.q ?? ""} className={`${fieldControlClass} block w-44`} /></label>
        {opciones.global ? (
          <label className="text-xs">Colegio
            <select name="colegioId" defaultValue={filtros.colegioId ?? ""} className={`${fieldControlClass} block w-44`}>
              <option value="">Todos</option>
              {opciones.colegios.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
        ) : null}
        {opciones.global ? (
          <label className="text-xs">Asesor
            <select name="asesorProfileId" defaultValue={filtros.asesorProfileId ?? ""} className={`${fieldControlClass} block w-44`}>
              <option value="">Todos</option>
              {opciones.asesores.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
            </select>
          </label>
        ) : null}
        <label className="text-xs">Estado plan
          <select name="estadoPlan" defaultValue={filtros.estadoPlan ?? ""} className={`${fieldControlClass} block w-36`}>
            <option value="">Todos</option>
            {ESTADOS_PLAN.map((e) => <option key={e} value={e}>{ESTADO_PLAN_LABEL[e]}</option>)}
          </select>
        </label>
        <label className="text-xs">Avance
          <select name="avance" defaultValue={filtros.avance ?? ""} className={`${fieldControlClass} block w-36`}>
            <option value="">Todos</option>
            {AVANCES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
          </select>
        </label>
        <label className="text-xs">Inducción
          <select name="induccionId" defaultValue={filtros.induccionId ?? ""} className={`${fieldControlClass} block w-40`}>
            <option value="">Todas</option>
            {opciones.inducciones.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}
          </select>
        </label>
        <label className="text-xs">Próxima ≤<input name="hastaProxima" type="date" defaultValue={one(sp.hastaProxima)} className={`${fieldControlClass} block w-40`} /></label>
        <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="atrasados" value="1" defaultChecked={filtros.atrasados} /> Solo atrasados</label>
        <label className="text-xs">Orden
          <select name="sort" defaultValue={sortField} className={`${fieldControlClass} block w-32`}>
            <option value="colegio">Colegio</option>
            <option value="progreso">Progreso</option>
          </select>
        </label>
        <label className="text-xs">Dir
          <select name="dir" defaultValue={dir} className={`${fieldControlClass} block w-24`}>
            <option value="asc">Asc</option>
            <option value="desc">Desc</option>
          </select>
        </label>
        <button type="submit" className="rounded-md border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">Aplicar</button>
      </form>

      {pagina.items.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="size-8" />}
          title="Sin planes de recuperación"
          description="No hay planes para los filtros seleccionados. Los planes se generan desde un diagnóstico finalizado con nivel Regular o Crítico."
        />
      ) : (
        <>
          {/* Escritorio: matriz */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[800px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-left dark:border-zinc-800">
                  <th className="p-2">Colegio</th>
                  <th className="p-2">Estado</th>
                  <th className="p-2 w-44">Progreso total</th>
                  <th className="p-2">Responsable</th>
                  <th className="p-2">Próxima acción / fecha</th>
                  {columnas.map((c) => <th key={c.id} className="p-2 text-xs">{c.nombre}</th>)}
                  <th className="p-2"></th>
                </tr>
              </thead>
              <tbody>
                {pagina.items.map((f) => (
                  <tr key={f.planId} className="border-b border-zinc-100 align-top dark:border-zinc-900">
                    <td className="p-2">
                      <div className="font-medium">{f.colegioNombre}</div>
                      <div className="text-xs text-zinc-500">{f.diagnosticoNivelNombre ?? "—"}</div>
                    </td>
                    <td className="p-2"><EstadoPlanBadge estado={f.estado} />{f.atrasado ? <span className="ml-1 inline-flex items-center gap-0.5 text-xs font-medium text-red-700 dark:text-red-400"><TriangleAlert className="size-3" aria-hidden /> Atrasado</span> : null}</td>
                    <td className="p-2"><ProgressStatus progreso={f.progreso} vencida={f.atrasado} /></td>
                    <td className="p-2 text-xs">{f.responsableNombre ?? "—"}</td>
                    <td className="p-2 text-xs">
                      {f.proximaFecha ? <div>{f.proximaFecha.toLocaleDateString("es")}</div> : <span className="text-zinc-400">—</span>}
                      {f.proximaAccion ? <div className="text-zinc-500">{f.proximaAccion}</div> : null}
                    </td>
                    {columnas.map((c) => <td key={c.id} className="p-2"><Celda fila={f} code={c.code} /></td>)}
                    <td className="p-2"><Link href={`/recuperacion/${f.planId}`} className="text-xs text-sky-700 underline dark:text-sky-400">Detalle</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Móvil: tarjetas */}
          <div className="flex flex-col gap-3 md:hidden">
            {pagina.items.map((f) => (
              <article key={f.planId} className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-medium">{f.colegioNombre}</h2>
                    <p className="text-xs text-zinc-500">{f.diagnosticoNivelNombre ?? "—"}</p>
                  </div>
                  <div className="text-right"><EstadoPlanBadge estado={f.estado} />{f.atrasado ? <div className="text-xs font-medium text-red-700 dark:text-red-400">Atrasado</div> : null}</div>
                </div>
                <ProgressStatus progreso={f.progreso} vencida={f.atrasado} />
                <p className="text-xs"><span className="text-zinc-500">Responsable:</span> {f.responsableNombre ?? "—"}</p>
                <p className="text-xs"><span className="text-zinc-500">Próxima:</span> {f.proximaFecha ? f.proximaFecha.toLocaleDateString("es") : "—"}{f.proximaAccion ? ` · ${f.proximaAccion}` : ""}</p>
                <ul className="flex flex-col gap-1">
                  {columnas.map((c) => (
                    <li key={c.id} className="flex justify-between gap-2 text-xs">
                      <span className="text-zinc-600 dark:text-zinc-400">{c.nombre}</span>
                      <Celda fila={f} code={c.code} />
                    </li>
                  ))}
                </ul>
                <Link href={`/recuperacion/${f.planId}`} className="text-xs text-sky-700 underline dark:text-sky-400">Ver detalle</Link>
              </article>
            ))}
          </div>

          <Pagination basePath="/recuperacion" params={params} page={pagina.page} totalPages={pagina.totalPages} hasPrevious={pagina.hasPreviousPage} hasNext={pagina.hasNextPage} total={pagina.total} />
        </>
      )}
    </div>
  );
}
