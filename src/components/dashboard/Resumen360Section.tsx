import Link from "next/link";
import { NivelBadge } from "@/components/diagnosticos/NivelBadge";
import { EstadoPlanBadge } from "@/components/recuperacion/PlanBadges";
import { ProgressStatus } from "@/components/ui/ProgressStatus";
import { getResumen360 } from "@/modules/dashboard/services/perfil360-service";
import type { EstadoPlan } from "@/modules/recuperacion/estados";

function Kpi({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
      <p className="text-xs uppercase text-zinc-500">{label}</p>
      <div className="mt-1 text-sm font-medium">{value}</div>
    </div>
  );
}

/** Resumen consolidado del perfil 360 (servicio agregador; secciones acotadas). */
export async function Resumen360Section({ colegioId }: { colegioId: string }) {
  const r = await getResumen360(colegioId);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Resumen 360°</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi
          label="Último diagnóstico"
          value={
            r.ultimoDiagnostico ? (
              <span className="flex items-center gap-2">
                <NivelBadge code={r.ultimoDiagnostico.nivelCode} nombre={r.ultimoDiagnostico.nivelNombre} />
                {r.ultimoDiagnostico.porcentaje !== null ? `${r.ultimoDiagnostico.porcentaje.toFixed(2)}%` : ""}
              </span>
            ) : (
              <span className="text-zinc-500">Sin diagnóstico</span>
            )
          }
        />
        <Kpi label="Historial diagnósticos" value={r.historialDiagnosticos} />
        <Kpi
          label="Plan activo"
          value={r.planActivo ? <Link href={`/recuperacion/${r.planActivo.id}`} className="underline"><EstadoPlanBadge estado={r.planActivo.estado as EstadoPlan} /></Link> : <span className="text-zinc-500">—</span>}
        />
        <Kpi label="Alertas activas" value={r.alertasActivas} />
        <Kpi label="Tickets abiertos" value={r.ticketsAbiertos} />
        <Kpi label="Tickets vencidos" value={r.ticketsVencidos} />
        <div className="col-span-2 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
          <p className="text-xs uppercase text-zinc-500">Avance del plan</p>
          {r.planActivo ? <div className="mt-2"><ProgressStatus progreso={r.planActivo.progreso} /></div> : <p className="mt-1 text-sm text-zinc-500">Sin plan activo.</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
          <p className="text-xs uppercase text-zinc-500">Próximas tareas</p>
          {r.proximasTareas.length === 0 ? (
            <p className="mt-1 text-sm text-zinc-500">Sin tareas próximas.</p>
          ) : (
            <ul className="mt-1 flex flex-col gap-1 text-sm">
              {r.proximasTareas.map((t) => (
                <li key={t.id} className="flex justify-between gap-2">
                  <span>{t.titulo}</span>
                  <span className="text-xs text-zinc-500">{t.proximaFecha ? t.proximaFecha.toLocaleDateString("es") : ""} · {t.avance}%</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
          <p className="text-xs uppercase text-zinc-500">Actividad reciente</p>
          {r.actividadReciente.length === 0 ? (
            <p className="mt-1 text-sm text-zinc-500">Sin actividad.</p>
          ) : (
            <ul className="mt-1 flex flex-col gap-1 text-sm">
              {r.actividadReciente.map((a, i) => (
                <li key={i} className="flex justify-between gap-2">
                  <span><span className="text-zinc-500">{a.tipo}:</span> {a.texto}</span>
                  <span className="text-xs text-zinc-500">{a.fecha.toLocaleDateString("es")}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
