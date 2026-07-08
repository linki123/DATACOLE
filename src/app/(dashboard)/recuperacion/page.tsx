import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Activity, BarChart3, CalendarClock, ChevronDown, ClipboardList, CircleCheck, TriangleAlert } from "lucide-react";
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
import { enlaceInduccion, rutaInducciones } from "@/modules/recuperacion/navegacion";
import type { MatrizFila, MatrizFiltros } from "@/modules/recuperacion/types";

export const metadata: Metadata = { title: "Ruta de Inducciones | Sistema de Gestión de Colegios" };

const ESTADOS_PLAN: EstadoPlan[] = ["ABIERTO", "EN_PROGRESO", "CERRADO", "CANCELADO"];

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v ?? "").trim();
}

/** Conteo de inducciones por estado a partir de las celdas del plan. */
function conteoInducciones(f: MatrizFila): { pendientes: number; enProceso: number; completadas: number; total: number } {
  let pendientes = 0, enProceso = 0, completadas = 0;
  const celdas = Object.values(f.celdas);
  for (const c of celdas) {
    if (c.estado === "COMPLETADA") completadas++;
    else if (c.estado === "PENDIENTE") pendientes++;
    else enProceso++; // EN_PROGRESO
  }
  return { pendientes, enProceso, completadas, total: celdas.length };
}

/** Bloque por colegio: resumen visible + inducciones individuales al expandir. */
function ColegioCard({ f, columnas }: { f: MatrizFila; columnas: { id: string; code: string; nombre: string }[] }) {
  const c = conteoInducciones(f);
  return (
    <details className="group surface-card overflow-hidden p-0">
      <summary className="flex cursor-pointer list-none flex-col gap-3 p-4 focus-ring [&::-webkit-details-marker]:hidden">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-foreground">{f.colegioNombre}</h2>
              <EstadoPlanBadge estado={f.estado} />
              {f.atrasado ? <span className="inline-flex items-center gap-0.5 rounded-full border border-red-300 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"><TriangleAlert className="size-3" aria-hidden /> Atrasado</span> : null}
            </div>
            <p className="mt-0.5 text-xs text-muted">Asesor: {f.responsableNombre ?? "Sin asesor"} · Diagnóstico: {f.diagnosticoNivelNombre ?? "—"}</p>
          </div>
          <ChevronDown className="size-5 shrink-0 text-muted transition-transform duration-200 motion-reduce:transition-none group-open:rotate-180" aria-hidden />
        </div>

        <ProgressStatus progreso={f.progreso} vencida={f.atrasado} />

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-full border border-zinc-300 bg-zinc-50 px-2 py-0.5 font-medium text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">{c.pendientes} pendientes</span>
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">{c.enProceso} en proceso</span>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">{c.completadas} completadas</span>
          {f.proximaFecha ? (
            <span className="inline-flex items-center gap-1 text-muted"><CalendarClock className="size-3.5" aria-hidden /> Próxima: {f.proximaFecha.toLocaleDateString("es")}{f.proximaAccion ? ` · ${f.proximaAccion}` : ""}</span>
          ) : (
            <span className="text-muted">Sin próxima acción</span>
          )}
        </div>
      </summary>

      <div className="flex flex-col gap-2 border-t border-app-border p-4">
        {columnas.filter((col) => f.celdas[col.code]).length === 0 ? (
          <p className="text-sm text-muted">Esta ruta aún no tiene inducciones.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-app-border">
            {columnas.filter((col) => f.celdas[col.code]).map((col) => {
              const celda = f.celdas[col.code]!;
              return (
                <li key={col.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <Link href={enlaceInduccion(f.planId, celda.planInduccionId)} className="min-w-0 truncate font-medium text-primary-700 hover:underline dark:text-primary-300">{col.nombre}</Link>
                  <InduccionEstadoBadge estado={celda.estado} progreso={celda.progreso} />
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex flex-wrap gap-3 pt-1 text-xs">
          <Link href={rutaInducciones(f.planId)} className="font-medium text-primary-700 underline dark:text-primary-300">Abrir ruta completa →</Link>
          <Link href={`/colegios/${f.colegioId}?tab=recuperacion`} className="text-muted underline">Ver colegio</Link>
        </div>
      </div>
    </details>
  );
}

export default async function RutaInduccionesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "recuperacion.ver")) return <AccessDenied />;

  const sp = await searchParams;
  const estadoPlanRaw = one(sp.estadoPlan);
  const filtros: MatrizFiltros = {
    q: one(sp.q) || undefined,
    asesorProfileId: one(sp.asesorProfileId) || undefined,
    estadoPlan: ESTADOS_PLAN.includes(estadoPlanRaw as EstadoPlan) ? (estadoPlanRaw as EstadoPlan) : undefined,
    atrasados: one(sp.atrasados) === "1",
  };

  const [{ columnas, pagina, resumen }, opciones] = await Promise.all([
    getMatrizRecuperacion({ filtros, sort: { field: "colegio", dir: "asc" }, pagination: { page: one(sp.page) || 1 } }),
    getMatrizFiltrosOpciones(),
  ]);

  const params = { q: filtros.q, asesorProfileId: filtros.asesorProfileId, estadoPlan: filtros.estadoPlan, atrasados: filtros.atrasados ? "1" : undefined };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={ClipboardList}
        title="Ruta de Inducciones"
        description="Seguimiento de inducciones por colegio: avance, próxima acción y qué necesita atención."
        actions={<Link href="/dashboard" className="text-sm text-zinc-600 underline dark:text-zinc-400">Volver</Link>}
      />

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Rutas activas" value={resumen.planesActivos} icon={Activity} tono="azul" />
        <StatCard label="Rutas atrasadas" value={resumen.planesAtrasados} icon={TriangleAlert} tono="rojo" />
        <StatCard label="Inducciones completadas" value={resumen.induccionesCompletadas} icon={CircleCheck} tono="verde" />
        <StatCard label="Criterios pendientes" value={resumen.criteriosPendientes} icon={CalendarClock} tono="ambar" />
        <StatCard label="Progreso promedio" value={`${resumen.progresoPromedio.toFixed(0)}%`} icon={BarChart3} tono="ambar" />
      </section>

      {/* Filtros mínimos: solo lo necesario para decidir qué hacer. */}
      <form className="flex flex-wrap items-end gap-2" method="get">
        <label className="text-xs">Buscar colegio<input name="q" defaultValue={filtros.q ?? ""} className={`${fieldControlClass} block w-48`} /></label>
        {opciones.global ? (
          <label className="text-xs">Asesor
            <select name="asesorProfileId" defaultValue={filtros.asesorProfileId ?? ""} className={`${fieldControlClass} block w-44`}>
              <option value="">Todos</option>
              {opciones.asesores.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
            </select>
          </label>
        ) : null}
        <label className="text-xs">Estado
          <select name="estadoPlan" defaultValue={filtros.estadoPlan ?? ""} className={`${fieldControlClass} block w-36`}>
            <option value="">Todos</option>
            {ESTADOS_PLAN.map((e) => <option key={e} value={e}>{ESTADO_PLAN_LABEL[e]}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="atrasados" value="1" defaultChecked={filtros.atrasados} /> Solo atrasadas</label>
        <button type="submit" className="rounded-md border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">Aplicar</button>
      </form>

      {pagina.items.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="size-8" />}
          title="Sin rutas de inducciones"
          description="No hay rutas para los filtros seleccionados. Cada colegio tiene una única ruta vigente, creada automáticamente al registrarlo."
        />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            {pagina.items.map((f) => <ColegioCard key={f.planId} f={f} columnas={columnas} />)}
          </div>
          <Pagination basePath="/recuperacion" params={params} page={pagina.page} totalPages={pagina.totalPages} hasPrevious={pagina.hasPreviousPage} hasNext={pagina.hasNextPage} total={pagina.total} />
        </>
      )}
    </div>
  );
}
