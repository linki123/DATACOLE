import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { GraficoBarras, GraficoTorta } from "@/components/dashboard/DashboardCharts";
import { fieldControlClass } from "@/components/ui/FormField";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getDashboard, getOpcionesFiltro } from "@/modules/dashboard/services/dashboard-service";
import type { DashboardData, DashboardFiltros } from "@/modules/dashboard/types";

export const metadata: Metadata = { title: "Panel | Sistema de Gestión de Colegios" };

type Card = { href: string; title: string; description: string };

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v ?? "").trim();
}
function parseFecha(v: string): Date | undefined {
  if (!v) return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function Kpi({ label, value, periodo }: { label: string; value: string | number; periodo?: boolean }) {
  return (
    <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <p className="text-xs uppercase text-zinc-500">
        {label} {periodo ? <span className="rounded bg-zinc-100 px-1 text-[10px] dark:bg-zinc-800">periodo</span> : <span className="rounded bg-sky-100 px-1 text-[10px] text-sky-700 dark:bg-sky-950/40 dark:text-sky-300">actual</span>}
      </p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function pct(c: { cumplidos: number; total: number }): string {
  if (c.total === 0) return "—";
  return `${c.cumplidos}/${c.total} (${Math.round((c.cumplidos / c.total) * 100)}%)`;
}

export default async function DashboardHomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const cards: Card[] = [
    hasPermission(user, "usuarios.ver") && { href: "/usuarios", title: "Usuarios", description: "Gestiona usuarios, roles y perfiles de asesor." },
    hasPermission(user, "colegios.ver") && { href: "/colegios", title: "Colegios", description: "Administra colegios, estado y datos de contacto." },
    hasPermission(user, "asesores.ver") && { href: "/asesores", title: "Asesores", description: "Carga, semáforo y asignación de colegios." },
    hasPermission(user, "recuperacion.ver") && { href: "/recuperacion", title: "Recuperación", description: "Matriz de seguimiento de inducciones por colegio." },
    hasPermission(user, "tickets.ver") && { href: "/tickets", title: "Tickets", description: "Mesa de acuerdos: estados, SLA y seguimiento." },
    hasPermission(user, "notificaciones.ver") && { href: "/alertas", title: "Notificaciones", description: "Alertas operativas dirigidas a ti." },
    hasPermission(user, "reportes.exportar") && { href: "/reportes", title: "Reportes", description: "Exporta colegios, diagnósticos, CRM, tickets y ejecutivo en PDF/Excel." },
    hasPermission(user, "configuracion.gestionar") && { href: "/configuracion/diagnostico", title: "Configuración", description: "Diagnóstico, recuperación, CRM, tickets, alertas, estados y semáforo." },
    { href: "/perfil/seguridad", title: "Mi seguridad", description: "Cambia tu contraseña." },
  ].filter((c): c is Card => Boolean(c));

  const verDashboard = hasPermission(user, "dashboard.ver");
  const sp = await searchParams;
  const filtros: DashboardFiltros = {
    desde: parseFecha(one(sp.desde)),
    hasta: parseFecha(one(sp.hasta)),
    asesorProfileId: one(sp.asesorProfileId) || undefined,
    ciudad: one(sp.ciudad) || undefined,
    estadoColegioId: one(sp.estadoColegioId) || undefined,
  };
  let data: DashboardData | null = null;
  let opciones: Awaited<ReturnType<typeof getOpcionesFiltro>> | null = null;
  if (verDashboard) {
    [data, opciones] = await Promise.all([getDashboard(filtros), getOpcionesFiltro()]);
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Panel</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Bienvenido, {user.name}.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <Link key={card.href} href={card.href} className="rounded-lg border border-zinc-200 p-5 transition-colors hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:border-zinc-700 dark:hover:bg-zinc-900">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">{card.title}</h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{card.description}</p>
          </Link>
        ))}
      </div>

      {verDashboard && data && opciones ? (
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-medium">Indicadores {data.alcanceGlobal ? "(global)" : "(mis colegios)"}</h2>
          </div>

          <form className="flex flex-wrap items-end gap-2" method="get">
            <label className="text-xs">Desde<input name="desde" type="date" defaultValue={one(sp.desde)} className={`${fieldControlClass} block w-40`} /></label>
            <label className="text-xs">Hasta<input name="hasta" type="date" defaultValue={one(sp.hasta)} className={`${fieldControlClass} block w-40`} /></label>
            {opciones.global ? (
              <>
                <label className="text-xs">Asesor
                  <select name="asesorProfileId" defaultValue={filtros.asesorProfileId ?? ""} className={`${fieldControlClass} block w-44`}>
                    <option value="">Todos</option>
                    {opciones.asesores.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                  </select>
                </label>
                <label className="text-xs">Ciudad
                  <select name="ciudad" defaultValue={filtros.ciudad ?? ""} className={`${fieldControlClass} block w-40`}>
                    <option value="">Todas</option>
                    {opciones.ciudades.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="text-xs">Estado
                  <select name="estadoColegioId" defaultValue={filtros.estadoColegioId ?? ""} className={`${fieldControlClass} block w-40`}>
                    <option value="">Todos</option>
                    {opciones.estados.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
                  </select>
                </label>
              </>
            ) : null}
            <button type="submit" className="rounded-md border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">Aplicar</button>
          </form>

          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <Kpi label="Colegios activos" value={data.colegios.activos} />
            <Kpi label="Sin asesor" value={data.colegios.sinAsignar} />
            <Kpi label="Sin diagnóstico" value={data.diagnostico.sinDiagnostico} />
            <Kpi label="Diagnósticos finalizados" value={data.diagnostico.finalizadosPeriodo} periodo />
            <Kpi label="Planes activos" value={data.recuperacion.activos} />
            <Kpi label="Planes atrasados" value={data.recuperacion.atrasados} />
            <Kpi label="Tareas vencidas" value={data.recuperacion.tareasVencidas} />
            <Kpi label="Acuerdos vencidos" value={data.crm.acuerdosVencidos} />
            <Kpi label="Reuniones próximas" value={data.crm.reunionesProximas} />
            <Kpi label="Contactos principales faltantes" value={data.crm.contactosPrincipalesFaltantes} />
            <Kpi label="Tickets sin responsable" value={data.tickets.sinResponsable} />
            <Kpi label="Tickets vencidos" value={data.tickets.vencidos} />
            <Kpi label="Cumplimiento resolución" value={pct(data.tickets.cumplimientoResolucion)} periodo />
            <Kpi label="Cumplimiento 1.ª respuesta" value={pct(data.tickets.cumplimientoPrimeraRespuesta)} periodo />
            <Kpi label="Prom. resolución (h)" value={data.tickets.promedioResolucionHoras ?? "—"} periodo />
            <Kpi label="Prom. 1.ª respuesta (h)" value={data.tickets.promedioPrimeraRespuestaHoras ?? "—"} periodo />
          </section>

          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <GraficoTorta titulo="Salud actual (último diagnóstico)" datos={data.diagnostico.distribucionNivelActual} />
            <GraficoBarras titulo="Tickets por estado" datos={data.tickets.porEstado} />
            <GraficoBarras titulo="Colegios por estado" datos={data.colegios.porEstado} />
          </section>
        </div>
      ) : null}
    </div>
  );
}
