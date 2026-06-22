import { Circle, CircleAlert, CircleCheck, CircleDot, TriangleAlert, type LucideIcon } from "lucide-react";
import { ESTADO_INDUCCION_LABEL, ESTADO_INDUCCION_TONO, type EstadoInduccion } from "@/modules/recuperacion/induccion-estado";
import type { Tono } from "@/lib/progress";

const TONO_TEXT: Record<Tono, string> = {
  gris: "text-zinc-600 dark:text-zinc-400",
  rojo: "text-red-700 dark:text-red-400",
  ambar: "text-amber-700 dark:text-amber-400",
  verde: "text-emerald-700 dark:text-emerald-400",
  azul: "text-sky-700 dark:text-sky-400",
};
const TONO_PILL: Record<Tono, string> = {
  gris: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  rojo: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300",
  ambar: "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  verde: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  azul: "bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300",
};
const ICONO: Record<EstadoInduccion, LucideIcon> = {
  PENDIENTE: Circle,
  EN_PROGRESO: CircleDot,
  COMPLETADA: CircleCheck,
  VENCIDA: TriangleAlert,
};

/**
 * Insignia accesible del estado de una inducción (texto + icono + % + color; no
 * depende solo del color). `pill` para resaltar (stepper/ficha), inline para celdas.
 */
export function InduccionEstadoBadge({
  estado,
  progreso,
  pill = false,
}: {
  estado: EstadoInduccion;
  progreso?: number | null;
  pill?: boolean;
}) {
  const tono = ESTADO_INDUCCION_TONO[estado];
  const Icon = ICONO[estado] ?? CircleAlert;
  const label = ESTADO_INDUCCION_LABEL[estado];
  const pct = progreso !== null && progreso !== undefined ? `${Math.round(progreso)}%` : "";
  const aria = pct ? `${label}, ${pct}` : label;
  if (pill) {
    return (
      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${TONO_PILL[tono]}`} aria-label={aria}>
        <Icon className="size-3.5" aria-hidden />
        {label}
        {pct ? <span className="tabular-nums">· {pct}</span> : null}
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${TONO_TEXT[tono]}`} aria-label={aria}>
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {label}
      {pct ? <span className="tabular-nums">{pct}</span> : null}
    </span>
  );
}
