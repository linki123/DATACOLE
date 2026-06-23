import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  Building2,
  CalendarClock,
  ClipboardList,
  FileText,
  Settings,
  Ticket,
  TriangleAlert,
  UserCog,
  Users,
} from "lucide-react";
import { GraficoBarras, GraficoTorta } from "@/components/dashboard/DashboardCharts";
import { ActionCard } from "@/components/ui/ActionCard";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { StatCard } from "@/components/ui/StatCard";
import { fieldControlClass } from "@/components/ui/FormField";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getDashboard, getOpcionesFiltro } from "@/modules/dashboard/services/dashboard-service";
import type { DashboardData, DashboardFiltros } from "@/modules/dashboard/types";

export const metadata: Metadata = { title: "Panel | DATACOLE" };

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v ?? "").trim();
}
function parseFecha(v: string): Date | undefined {
  if (!v) return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
}
function pct(c: { cumplidos: number; total: number }): string {
  if (c.total === 0) return "—";
  return `${Math.round((c.cumplidos / c.total) * 100)}%`;
}
function saludo(): string {
  const h = new Date().getHours();
  if (h < 12) return "Buenos días";
  if (h < 19) return "Buenas tardes";
  return "Buenas noches";
}

export default async function DashboardHomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const accesos = [
    hasPermission(user, "colegios.ver") && { href: "/colegios", title: "Colegios", description: "Cartera, asignaciones y progreso.", icon: Building2, tono: "azul" as const },
    hasPermission(user, "recuperacion.ver") && { href: "/recuperacion", title: "Recuperación", description: "Seguimiento de inducciones por colegio.", icon: ClipboardList, tono: "verde" as const },
    hasPermission(user, "tickets.ver") && { href: "/tickets", title: "Tickets", description: "Mesa de acuerdos: estados y SLA.", icon: Ticket, tono: "ambar" as const },
    hasPermission(user, "asesores.ver") && { href: "/asesores", title: "Asesores", description: "Carga y asignación de colegios.", icon: Users, tono: "azul" as const },
    hasPermission(user, "reportes.exportar") && { href: "/reportes", title: "Reportes", description: "Exporta en PDF/Excel.", icon: FileText, tono: "azul" as const },
    hasPermission(user, "usuarios.ver") && { href: "/usuarios", title: "Usuarios", description: "Usuarios, roles y perfiles.", icon: UserCog, tono: "gris" as const },
    hasPermission(user, "configuracion.gestionar") && { href: "/configuracion/diagnostico", title: "Configuración", description: "Catálogos y parámetros del sistema.", icon: Settings, tono: "gris" as const },
  ].filter((c): c is { href: string; title: string; description: string; icon: typeof Building2; tono: "azul" | "verde" | "ambar" | "gris" } => Boolean(c));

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
      <PageHeader title={`${saludo()}, ${user.name.split(" ")[0]}`} description="Resumen del estado operativo de la plataforma." />

      {verDashboard && data && opciones ? (
        <>
          <SectionCard
            title={`Indicadores ${data.alcanceGlobal ? "· alcance global" : "· mis colegios"}`}
            description="Filtra por periodo y alcance. Los indicadores marcados como «periodo» dependen del rango."
          >
            <form className="flex flex-wrap items-end gap-2" method="get">
              <label className="text-xs text-muted">Desde<input name="desde" type="date" defaultValue={one(sp.desde)} className={`${fieldControlClass} mt-1 block w-40`} /></label>
              <label className="text-xs text-muted">Hasta<input name="hasta" type="date" defaultValue={one(sp.hasta)} className={`${fieldControlClass} mt-1 block w-40`} /></label>
              {opciones.global ? (
                <>
                  <label className="text-xs text-muted">Asesor
                    <select name="asesorProfileId" defaultValue={filtros.asesorProfileId ?? ""} className={`${fieldControlClass} mt-1 block w-44`}>
                      <option value="">Todos</option>
                      {opciones.asesores.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                    </select>
                  </label>
                  <label className="text-xs text-muted">Ciudad
                    <select name="ciudad" defaultValue={filtros.ciudad ?? ""} className={`${fieldControlClass} mt-1 block w-40`}>
                      <option value="">Todas</option>
                      {opciones.ciudades.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </label>
                  <label className="text-xs text-muted">Estado
                    <select name="estadoColegioId" defaultValue={filtros.estadoColegioId ?? ""} className={`${fieldControlClass} mt-1 block w-40`}>
                      <option value="">Todos</option>
                      {opciones.estados.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
                    </select>
                  </label>
                </>
              ) : null}
              <Button type="submit" variant="primary">Aplicar</Button>
            </form>
          </SectionCard>

          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Cartera y recuperación</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              <StatCard label="Colegios activos" value={data.colegios.activos} icon={Building2} tono="azul" href={hasPermission(user, "colegios.ver") ? "/colegios" : undefined} />
              <StatCard label="Sin asesor" value={data.colegios.sinAsignar} icon={Users} tono={data.colegios.sinAsignar > 0 ? "ambar" : "verde"} />
              <StatCard label="Planes activos" value={data.recuperacion.activos} icon={ClipboardList} tono="azul" href={hasPermission(user, "recuperacion.ver") ? "/recuperacion" : undefined} />
              <StatCard label="Planes atrasados" value={data.recuperacion.atrasados} icon={TriangleAlert} tono={data.recuperacion.atrasados > 0 ? "rojo" : "verde"} />
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Riesgo y vencimientos</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              <StatCard label="Sin diagnóstico" value={data.diagnostico.sinDiagnostico} icon={TriangleAlert} tono={data.diagnostico.sinDiagnostico > 0 ? "ambar" : "verde"} />
              <StatCard label="Tareas vencidas" value={data.recuperacion.tareasVencidas} icon={CalendarClock} tono={data.recuperacion.tareasVencidas > 0 ? "rojo" : "verde"} />
              <StatCard label="Acuerdos vencidos" value={data.crm.acuerdosVencidos} icon={CalendarClock} tono={data.crm.acuerdosVencidos > 0 ? "rojo" : "verde"} />
              <StatCard label="Reuniones próximas" value={data.crm.reunionesProximas} icon={CalendarClock} tono="azul" />
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Soporte y productividad</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              <StatCard label="Tickets sin responsable" value={data.tickets.sinResponsable} icon={Ticket} tono={data.tickets.sinResponsable > 0 ? "ambar" : "verde"} href={hasPermission(user, "tickets.ver") ? "/tickets" : undefined} />
              <StatCard label="Tickets vencidos" value={data.tickets.vencidos} icon={TriangleAlert} tono={data.tickets.vencidos > 0 ? "rojo" : "verde"} href={hasPermission(user, "tickets.ver") ? "/tickets" : undefined} />
              <StatCard label="Cumplimiento resolución" value={pct(data.tickets.cumplimientoResolucion)} icon={Ticket} tono="verde" hint="en el periodo" />
              <StatCard label="Prom. resolución (h)" value={data.tickets.promedioResolucionHoras ?? "—"} icon={CalendarClock} tono="azul" hint="en el periodo" />
            </div>
          </section>

          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <GraficoTorta titulo="Salud actual (último diagnóstico)" datos={data.diagnostico.distribucionNivelActual} />
            <GraficoBarras titulo="Tickets por estado" datos={data.tickets.porEstado} />
            <GraficoBarras titulo="Colegios por estado" datos={data.colegios.porEstado} />
          </section>
        </>
      ) : null}

      {accesos.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Accesos rápidos</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {accesos.map((c) => (
              <ActionCard key={c.href} href={c.href} title={c.title} description={c.description} icon={c.icon} tono={c.tono} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
