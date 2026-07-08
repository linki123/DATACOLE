import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CalendarClock, CalendarDays, CalendarPlus, CheckCircle2, ClipboardCheck, ClipboardList, ListChecks, TriangleAlert } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { StatCard } from "@/components/ui/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { getSessionUser } from "@/lib/session";
import { hasPermission } from "@/lib/rbac";
import { MetaEstadoBadge } from "@/components/metas/MetaEstadoBadge";
import { getMiJornada, type ActividadItem, type MetaOficial, type PendienteItem, type ProximaActividad } from "@/modules/jornada/services/jornada-service";
import { ETIQUETA_CUMPLIMIENTO, type EstadoCumplimiento } from "@/modules/cumplimiento/calificacion";

export const metadata: Metadata = { title: "Mi jornada | DATACOLE" };

function saludo(): string {
  const h = new Date().getHours();
  if (h < 12) return "Buenos días";
  if (h < 19) return "Buenas tardes";
  return "Buenas noches";
}

const CUMPLIMIENTO_CLASE: Record<EstadoCumplimiento, string> = {
  BUENO: "text-emerald-700 dark:text-emerald-400",
  EN_PROGRESO: "text-amber-700 dark:text-amber-400",
  REQUIERE_ATENCION: "text-red-700 dark:text-red-400",
};

function Actividad({ item }: { item: ActividadItem }) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-md border border-app-border px-3 py-2 text-sm">
      <span className="flex min-w-0 items-center gap-2">
        <CalendarClock className="size-4 shrink-0 text-teal-600" aria-hidden />
        <span className="min-w-0">
          <span className="block truncate font-medium text-foreground">{item.colegioNombre}</span>
          <span className="block truncate text-xs text-muted">{item.asunto} · {item.inducciones} inducción(es)</span>
        </span>
      </span>
      <span className="shrink-0 text-xs text-muted">{item.fecha.toLocaleString("es", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
    </li>
  );
}

function Lista({ items, vacio }: { items: ActividadItem[]; vacio: string }) {
  if (items.length === 0) return <p className="text-sm text-muted">{vacio}</p>;
  return <ul className="flex flex-col gap-1.5">{items.map((i) => <Actividad key={i.id} item={i} />)}</ul>;
}

function Pendientes({ items }: { items: PendienteItem[] }) {
  if (items.length === 0) return <p className="text-sm text-muted">Sin pendientes para hoy.</p>;
  return (
    <ul className="flex flex-col gap-1.5">
      {items.map((p) => (
        <li key={p.id} className="flex items-center justify-between gap-3 rounded-md border border-app-border px-3 py-2 text-sm">
          <span className="flex min-w-0 items-center gap-2">
            <ListChecks className="size-4 shrink-0 text-amber-500" aria-hidden />
            <span className="min-w-0"><span className="block truncate font-medium text-foreground">{p.titulo}</span>{p.colegioNombre ? <span className="block truncate text-xs text-muted">{p.colegioNombre}</span> : null}</span>
          </span>
          <span className="shrink-0 text-xs text-muted">{p.fecha.toLocaleString("es", { hour: "2-digit", minute: "2-digit" })}</span>
        </li>
      ))}
    </ul>
  );
}

/** Tarjeta de una meta diaria oficial: avance X / objetivo + estado. */
function MetaOficialCard({ m, icon: Icon }: { m: MetaOficial; icon: typeof CalendarClock }) {
  return (
    <div className="surface-card flex items-center justify-between gap-3 p-4">
      <span className="flex min-w-0 items-center gap-3">
        <Icon className="size-6 shrink-0 text-primary-600" aria-hidden />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-foreground">{m.nombre}</span>
          <span className="block text-2xl font-semibold tabular-nums text-foreground">
            {m.resultado ?? 0} <span className="text-base font-normal text-muted">/ {m.objetivo ?? "—"}</span>
          </span>
        </span>
      </span>
      <MetaEstadoBadge estado={m.estado} porcentaje={null} />
    </div>
  );
}

function Siguiente({ a }: { a: ProximaActividad }) {
  return (
    <Link href={a.href} className="flex items-center justify-between gap-3 rounded-lg border border-primary-200 bg-primary-50 p-4 text-sm dark:border-primary-900/50 dark:bg-primary-950/20">
      <span className="flex min-w-0 items-center gap-3">
        {a.tipo === "reunion" ? <CalendarClock className="size-6 shrink-0 text-teal-600" aria-hidden /> : <ListChecks className="size-6 shrink-0 text-amber-500" aria-hidden />}
        <span className="min-w-0">
          <span className="block text-xs uppercase tracking-wide text-muted">Siguiente actividad</span>
          <span className="block truncate font-semibold text-foreground">{a.titulo}</span>
          <span className="block truncate text-xs text-muted">{a.colegioNombre ?? "Sin colegio"} · {a.fecha.toLocaleString("es", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
        </span>
      </span>
      <ArrowRight className="size-5 shrink-0 text-primary-600" aria-hidden />
    </Link>
  );
}

export default async function MiJornadaPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const { nombre, data } = await getMiJornada();
  const puedeAgenda = hasPermission(user, "agenda.ver");
  const puedeColegios = hasPermission(user, "colegios.ver");
  const c = data.cumplimiento;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={ClipboardList}
        title={`${saludo()}, ${nombre.split(" ")[0]}`}
        description="Tu jornada operativa: siguiente actividad, reuniones y pendientes."
        actions={puedeAgenda ? <Link href="/agenda" className={buttonClasses("primary")}><CalendarDays className="size-4" /> Abrir calendario</Link> : null}
      />

      {/* Siguiente actividad: lo más próximo, con acción clara. */}
      {data.siguiente ? <Siguiente a={data.siguiente} /> : <EmptyState title="Sin actividades próximas" description="No tienes reuniones ni pendientes programados a futuro." />}

      {/* Acciones rápidas */}
      <div className="flex flex-wrap gap-2">
        {puedeAgenda ? <Link href="/agenda?vista=dia" className={buttonClasses("secondary", "sm")}><CalendarPlus className="size-4" /> Agendar reunión</Link> : null}
        {puedeColegios ? <Link href="/colegios" className={buttonClasses("secondary", "sm")}><ClipboardCheck className="size-4" /> Revisar colegio</Link> : null}
        {puedeAgenda ? <Link href="/agenda?vista=dia" className={buttonClasses("secondary", "sm")}><ListChecks className="size-4" /> Crear pendiente</Link> : null}
        {puedeAgenda ? <Link href="/agenda" className={buttonClasses("secondary", "sm")}><CalendarDays className="size-4" /> Calendario</Link> : null}
      </div>

      {/* Progreso diario: reuniones realizadas hoy + estado. */}
      <SectionCard title="Progreso diario" description="Reuniones realizadas hoy (hora de Lima).">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-xs uppercase text-muted">Realizadas hoy</p>
            <p className="text-3xl font-semibold text-foreground">{c.realizadasHoy}</p>
          </div>
          <div>
            <p className="text-xs uppercase text-muted">Estado</p>
            <p className={cn("text-lg font-semibold", CUMPLIMIENTO_CLASE[c.estado])}>{ETIQUETA_CUMPLIMIENTO[c.estado]}</p>
          </div>
          <div className="text-xs text-muted">
            <p>Objetivo del día: <span className="font-medium text-foreground">{c.umbral}+</span> (sin máximo)</p>
            <p>Programadas hoy: {c.programadasHoy} · Agendadas hoy: {c.agendadasHoy}</p>
          </div>
        </div>
      </SectionCard>

      {/* Trabajo de hoy */}
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Hoy</h2>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <SectionCard title="Reuniones de hoy" icon={CalendarClock}><Lista items={data.hoy} vacio="No tienes reuniones para hoy." /></SectionCard>
          <SectionCard title="Pendientes de hoy" icon={ListChecks}><Pendientes items={data.pendientesHoy} /></SectionCard>
        </div>
      </section>

      {/* Requiere atención */}
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Requiere atención</h2>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <SectionCard title="Reuniones vencidas" icon={TriangleAlert}><Lista items={data.vencidas} vacio="Sin reuniones vencidas." /></SectionCard>
          <SectionCard title="Pendientes de confirmar" icon={CalendarClock}><Lista items={data.porConfirmar} vacio="Nada por confirmar." /></SectionCard>
          <SectionCard title="Realizadas sin reporte" icon={ClipboardList}>{data.realizadasSinReporte.length === 0 ? <EmptyState title="Al día" description="Sin reportes pendientes." /> : <Lista items={data.realizadasSinReporte} vacio="" />}</SectionCard>
        </div>
      </section>

      {/* Mis metas oficiales de hoy: únicamente Reuniones agendadas y Colegios revisados. */}
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Mis metas de hoy</h2>
        {data.metasOficiales.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {data.metasOficiales.map((m) => (
              <MetaOficialCard key={m.code} m={m} icon={m.code === "REUNIONES_AGENDADAS" ? CalendarClock : ClipboardCheck} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">No hay metas diarias configuradas.</p>
        )}

        {/* Revisiones de hoy: sin/con cambios y colegios pendientes (fuente: revisiones, no reuniones). */}
        <SectionCard
          title="Revisiones de hoy"
          icon={ClipboardCheck}
          description="Colegios revisados desde el diagnóstico (acción «Finalizar revisión»)."
          actions={puedeColegios ? <Link href="/colegios" className={buttonClasses("secondary", "sm")}><ClipboardCheck className="size-4" /> Revisar colegio</Link> : null}
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Colegios revisados" value={data.revisiones.colegiosRevisadosHoy} icon={ClipboardCheck} tono="verde" />
            <StatCard label="Sin cambios" value={data.revisiones.sinCambiosHoy} icon={CheckCircle2} tono="azul" />
            <StatCard label="Con cambios" value={data.revisiones.conCambiosHoy} icon={TriangleAlert} tono="ambar" />
            <StatCard label="Pendientes de revisar" value={data.revisiones.colegiosPendientes} icon={ListChecks} tono={data.revisiones.colegiosPendientes > 0 ? "ambar" : "verde"} />
          </div>
        </SectionCard>

        <CollapsibleSection title="Ver más — resumen semanal de metas">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <StatCard label="Cumplidas (hoy)" value={data.metasHoy.cumplidas} icon={CheckCircle2} tono="verde" />
            <StatCard label="En progreso (hoy)" value={data.metasHoy.enProgreso} icon={CalendarClock} tono="ambar" />
            <StatCard label="Cumplidas (semana)" value={data.metasSemana.cumplidas} icon={CheckCircle2} tono="verde" href="/metas?periodicidad=SEMANAL" />
            <StatCard label="Cumpl. prom. (semana)" value={data.metasSemana.cumplimientoPromedio === null ? "—" : `${data.metasSemana.cumplimientoPromedio}%`} icon={ClipboardList} tono="azul" href="/metas?periodicidad=SEMANAL" />
          </div>
        </CollapsibleSection>
      </section>
    </div>
  );
}
