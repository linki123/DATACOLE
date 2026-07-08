import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  Building2,
  CalendarClock,
  ClipboardList,
  FileText,
  Settings,
  TriangleAlert,
  UserCog,
  Users,
} from "lucide-react";
import Link from "next/link";
import { GraficoBarras, GraficoTorta } from "@/components/dashboard/DashboardCharts";
import { ActionCard } from "@/components/ui/ActionCard";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { EmptyState } from "@/components/ui/EmptyState";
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
function saludo(): string {
  const h = new Date().getHours();
  if (h < 12) return "Buenos días";
  if (h < 19) return "Buenas tardes";
  return "Buenas noches";
}

export default async function DashboardHomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  // El dashboard ejecutivo (indicadores globales/comparativos) es solo para jefatura.
  // Quien no lo tenga (p. ej. asesor) va a su jornada operativa, sin ejecutar consultas globales.
  if (!hasPermission(user, "dashboard.ejecutivo.ver")) redirect("/mi-jornada");

  const accesos = [
    hasPermission(user, "colegios.ver") && { href: "/colegios", title: "Colegios", description: "Cartera, asignaciones y progreso.", icon: Building2, tono: "azul" as const },
    hasPermission(user, "recuperacion.ver") && { href: "/recuperacion", title: "Ruta de Inducciones", description: "Seguimiento de inducciones por colegio.", icon: ClipboardList, tono: "verde" as const },
    hasPermission(user, "asesores.ver") && { href: "/asesores", title: "Asesores", description: "Carga y asignación de colegios.", icon: Users, tono: "azul" as const },
    hasPermission(user, "reportes.exportar") && { href: "/reportes", title: "Reportes", description: "Exporta en PDF/Excel.", icon: FileText, tono: "azul" as const },
    hasPermission(user, "usuarios.ver") && { href: "/usuarios", title: "Usuarios", description: "Usuarios, roles y perfiles.", icon: UserCog, tono: "gris" as const },
    hasPermission(user, "configuracion.gestionar") && { href: "/configuracion/diagnostico", title: "Configuración", description: "Catálogos y parámetros del sistema.", icon: Settings, tono: "gris" as const },
  ].filter((c): c is { href: string; title: string; description: string; icon: typeof Building2; tono: "azul" | "verde" | "gris" } => Boolean(c));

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

  // «Requiere atención»: solo excepciones accionables (> 0), con enlace directo.
  type Atencion = { label: string; href: string; critico: boolean };
  const atencion: Atencion[] = data
    ? ([
        data.colegios.sinAsignar > 0 && { label: `${data.colegios.sinAsignar} colegio(s) sin asesor`, href: "/colegios", critico: false },
        data.recuperacion.atrasados > 0 && { label: `${data.recuperacion.atrasados} ruta(s) de inducciones atrasada(s)`, href: "/recuperacion", critico: true },
        data.diagnostico.sinDiagnostico > 0 && { label: `${data.diagnostico.sinDiagnostico} colegio(s) sin diagnóstico`, href: "/colegios", critico: false },
        data.recuperacion.criteriosPendientes > 0 && { label: `${data.recuperacion.criteriosPendientes} criterio(s) de inducción pendiente(s)`, href: "/recuperacion", critico: false },
        data.crm.acuerdosVencidos > 0 && { label: `${data.crm.acuerdosVencidos} acuerdo(s) vencido(s)`, href: "/recuperacion", critico: true },
      ].filter(Boolean) as Atencion[])
    : [];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={`${saludo()}, ${user.name.split(" ")[0]}`} description="Resumen del estado operativo de la plataforma." />

      {verDashboard && data && opciones ? (
        <>
          {/* 1. Requiere atención: excepciones accionables con enlace directo. */}
          <SectionCard title="Requiere atención" icon={TriangleAlert} description={`Excepciones que necesitan acción${data.alcanceGlobal ? " · alcance global" : " · mis colegios"}.`}>
            {atencion.length === 0 ? (
              <EmptyState title="Sin pendientes críticos" description="No hay excepciones que requieran acción inmediata en este alcance." />
            ) : (
              <ul className="flex flex-col gap-1.5">
                {atencion.map((a) => (
                  <li key={a.label}>
                    <Link href={a.href} className="flex items-center justify-between gap-3 rounded-md border border-app-border px-3 py-2 text-sm hover:bg-surface-muted/40">
                      <span className="flex min-w-0 items-center gap-2"><span className={`size-2 shrink-0 rounded-full ${a.critico ? "bg-red-500" : "bg-amber-500"}`} aria-hidden /><span className="truncate">{a.label}</span></span>
                      <span className="shrink-0 text-xs text-primary-700 dark:text-primary-300">Ir →</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          {/* 2. Indicadores clave (máx. 5). */}
          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Indicadores clave</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatCard label="Colegios activos" value={data.colegios.activos} icon={Building2} tono="azul" href={hasPermission(user, "colegios.ver") ? "/colegios" : undefined} />
              <StatCard label="Rutas activas" value={data.recuperacion.activos} icon={ClipboardList} tono="azul" href={hasPermission(user, "recuperacion.ver") ? "/recuperacion" : undefined} />
              <StatCard label="Reuniones próximas" value={data.crm.reunionesProximas} icon={CalendarClock} tono="azul" />
              <StatCard label="Acuerdos vencidos" value={data.crm.acuerdosVencidos} icon={TriangleAlert} tono={data.crm.acuerdosVencidos > 0 ? "rojo" : "verde"} />
            </div>
          </section>

          {/* 3. Detalle, gráficos y filtros: secundario (colapsado). */}
          <CollapsibleSection title="Ver más — detalle, gráficos y filtros">
            <div className="flex flex-col gap-6">
              <form className="flex flex-wrap items-end gap-2" method="get">
                <label className="text-xs text-muted">Desde<input name="desde" type="date" defaultValue={one(sp.desde)} className={`${fieldControlClass} mt-1 block w-40`} /></label>
                <label className="text-xs text-muted">Hasta<input name="hasta" type="date" defaultValue={one(sp.hasta)} className={`${fieldControlClass} mt-1 block w-40`} /></label>
                {opciones.global ? (
                  <>
                    <label className="text-xs text-muted">Asesor
                      <select name="asesorProfileId" defaultValue={filtros.asesorProfileId ?? ""} className={`${fieldControlClass} mt-1 block w-44`}><option value="">Todos</option>{opciones.asesores.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select>
                    </label>
                    <label className="text-xs text-muted">Ciudad
                      <select name="ciudad" defaultValue={filtros.ciudad ?? ""} className={`${fieldControlClass} mt-1 block w-40`}><option value="">Todas</option>{opciones.ciudades.map((c) => <option key={c} value={c}>{c}</option>)}</select>
                    </label>
                    <label className="text-xs text-muted">Estado
                      <select name="estadoColegioId" defaultValue={filtros.estadoColegioId ?? ""} className={`${fieldControlClass} mt-1 block w-40`}><option value="">Todos</option>{opciones.estados.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select>
                    </label>
                  </>
                ) : null}
                <Button type="submit" variant="secondary">Aplicar</Button>
              </form>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                <StatCard label="Sin asesor" value={data.colegios.sinAsignar} icon={Users} tono={data.colegios.sinAsignar > 0 ? "ambar" : "verde"} />
                <StatCard label="Rutas atrasadas" value={data.recuperacion.atrasados} icon={TriangleAlert} tono={data.recuperacion.atrasados > 0 ? "rojo" : "verde"} />
                <StatCard label="Sin diagnóstico" value={data.diagnostico.sinDiagnostico} icon={TriangleAlert} tono={data.diagnostico.sinDiagnostico > 0 ? "ambar" : "verde"} />
                <StatCard label="Criterios pendientes" value={data.recuperacion.criteriosPendientes} icon={CalendarClock} tono={data.recuperacion.criteriosPendientes > 0 ? "ambar" : "verde"} />
                <StatCard label="Acuerdos vencidos" value={data.crm.acuerdosVencidos} icon={CalendarClock} tono={data.crm.acuerdosVencidos > 0 ? "rojo" : "verde"} />
                <StatCard label="Reuniones próximas" value={data.crm.reunionesProximas} icon={CalendarClock} tono="azul" />
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <GraficoTorta titulo="Salud actual (último diagnóstico)" datos={data.diagnostico.distribucionNivelActual} />
                <GraficoBarras titulo="Colegios por estado" datos={data.colegios.porEstado} />
              </div>
            </div>
          </CollapsibleSection>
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
