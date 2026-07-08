import { ArrowDownRight, ArrowUpRight, Minus, Sparkles, CircleHelp } from "lucide-react";
import { SectionCard } from "@/components/ui/SectionCard";
import { StatCard } from "@/components/ui/StatCard";
import type { ComparacionDiagnostico } from "@/modules/diagnosticos/services/diagnostico-service";
import type { EstadoComparacion } from "@/modules/diagnosticos/comparacion";

const META: Record<EstadoComparacion, { label: (diff: number | null) => string; clase: string; icon: typeof Minus }> = {
  MEJORO: { label: (d) => `Mejoró${d ? ` +${d}` : ""}`, clase: "text-emerald-700 dark:text-emerald-400", icon: ArrowUpRight },
  EMPEORO: { label: (d) => `Empeoró${d ? ` ${d}` : ""}`, clase: "text-red-700 dark:text-red-400", icon: ArrowDownRight },
  SIN_CAMBIOS: { label: () => "Sin cambios", clase: "text-muted", icon: Minus },
  NUEVO: { label: () => "Nuevo", clase: "text-primary-700 dark:text-primary-300", icon: Sparkles },
  SIN_EVALUAR: { label: () => "Sin evaluar", clase: "text-amber-700 dark:text-amber-400", icon: CircleHelp },
};

/** Comparación visual del diagnóstico con su base: resumen, por módulo y por criterio. */
export function ComparacionDiagnosticoPanel({ comp }: { comp: ComparacionDiagnostico }) {
  if (!comp.tieneAnterior) {
    return (
      <SectionCard title="Comparación" description="Primer diagnóstico del colegio: no hay uno anterior con el cual comparar.">
        <p className="text-sm text-muted">Cuando exista un diagnóstico previo, aquí verás la evolución por criterio y módulo.</p>
      </SectionCard>
    );
  }
  return (
    <SectionCard title="Resumen de evolución" description={`Comparado con el diagnóstico base${comp.anterior?.fecha ? ` del ${comp.anterior.fecha.toLocaleDateString("es")}` : ""}.`}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="% anterior → actual" value={<span className="text-base">{comp.anterior?.porcentaje ?? "—"}% → {comp.actual.porcentaje ?? "—"}%</span>} tono="azul" />
        <StatCard label="Nivel" value={<span className="text-base">{comp.anterior?.nivelNombre ?? "—"} → {comp.actual.nivelNombre ?? "—"}</span>} tono="azul" />
        <StatCard label="Mejoraron" value={comp.totales.mejorados} icon={ArrowUpRight} tono="verde" />
        <StatCard label="Empeoraron" value={comp.totales.empeorados} icon={ArrowDownRight} tono={comp.totales.empeorados > 0 ? "rojo" : "verde"} />
        <StatCard label="Sin cambios" value={comp.totales.sinCambios} icon={Minus} tono="gris" />
      </div>

      <div className="mt-4 flex flex-col gap-4">
        {comp.modulos.map((m) => (
          <div key={m.code} className="rounded-lg border border-app-border">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-app-border bg-surface-muted/40 px-3 py-2">
              <span className="text-sm font-semibold text-foreground">{m.nombre}</span>
              <span className="text-xs text-muted">{m.mejoras} mejora(s) · {m.retrocesos} retroceso(s) · {m.pendientes} pendiente(s)</span>
            </div>
            <ul className="divide-y divide-app-border">
              {m.criterios.map((c) => {
                const meta = META[c.estado];
                const Icon = meta.icon;
                return (
                  <li key={c.criterioCode} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                    <span className="min-w-0 truncate font-medium text-foreground">{c.criterioNombre}</span>
                    <span className="flex items-center gap-3">
                      <span className="text-xs text-muted">{c.notaAnterior ?? "—"} → <b className="text-foreground">{c.notaActual ?? "—"}</b></span>
                      <span className={`inline-flex items-center gap-1 text-xs font-medium ${meta.clase}`}><Icon className="size-3.5" aria-hidden />{meta.label(c.diff)}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}
