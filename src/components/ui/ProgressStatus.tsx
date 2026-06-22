import { Circle, CircleAlert, CircleCheck, CircleDashed, CircleDot, TriangleAlert, type LucideIcon } from "lucide-react";
import { estadoProgreso, PROGRESO_LABEL, PROGRESO_TONO, type ProgresoEstado, type Tono } from "@/lib/progress";

/**
 * Indicador de progreso semántico y accesible. NO recalcula: recibe el porcentaje
 * del servidor. Muestra barra + porcentaje + estado textual + icono + color, con
 * `aria-label` (no depende solo del color). Variantes `full` (barra) y `compact`.
 */

const TONO_TEXT: Record<Tono, string> = {
  gris: "text-zinc-600 dark:text-zinc-400",
  rojo: "text-red-700 dark:text-red-400",
  ambar: "text-amber-700 dark:text-amber-400",
  verde: "text-emerald-700 dark:text-emerald-400",
  azul: "text-sky-700 dark:text-sky-400",
};
const TONO_BAR: Record<Tono, string> = {
  gris: "bg-zinc-400 dark:bg-zinc-600",
  rojo: "bg-red-500",
  ambar: "bg-amber-500",
  verde: "bg-emerald-500",
  azul: "bg-sky-500",
};
const ICONO: Record<ProgresoEstado, LucideIcon> = {
  no_agregada: CircleDashed,
  no_iniciada: Circle,
  avance_bajo: CircleAlert,
  en_progreso: CircleDot,
  completada: CircleCheck,
  vencida: TriangleAlert,
};

export function ProgressStatus({
  progreso,
  vencida = false,
  variant = "full",
  className = "",
}: {
  progreso: number | null;
  vencida?: boolean;
  variant?: "full" | "compact";
  className?: string;
}) {
  const estado = estadoProgreso(progreso, { vencida });
  const tono = PROGRESO_TONO[estado];
  const label = PROGRESO_LABEL[estado];
  const pct = Math.max(0, Math.min(100, progreso ?? 0));
  const Icon = ICONO[estado];
  const pctText = progreso !== null ? `${pct.toFixed(0)}%` : "";
  const aria = progreso !== null ? `${label}, ${pctText}` : label;

  if (variant === "compact") {
    return (
      <span className={`inline-flex items-center gap-1 text-xs font-medium ${TONO_TEXT[tono]} ${className}`} aria-label={aria}>
        <Icon className="size-3.5 shrink-0" aria-hidden />
        <span>{label}</span>
        {progreso !== null ? <span className="tabular-nums">{pctText}</span> : null}
      </span>
    );
  }

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className={`inline-flex items-center gap-1 font-medium ${TONO_TEXT[tono]}`}>
          <Icon className="size-3.5 shrink-0" aria-hidden />
          {label}
        </span>
        {progreso !== null ? <span className="tabular-nums text-zinc-600 dark:text-zinc-400">{pctText}</span> : null}
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded bg-zinc-200 dark:bg-zinc-800"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={aria}
      >
        <div className={`h-full rounded ${TONO_BAR[tono]}`} style={{ width: `${pct}%` }} aria-hidden />
      </div>
    </div>
  );
}
