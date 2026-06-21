import { cn } from "@/lib/utils";
import { ESTADO_PLAN_LABEL, type EstadoPlan } from "@/modules/recuperacion/estados";

const ESTADO_STYLES: Record<EstadoPlan, string> = {
  ABIERTO: "bg-sky-100 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300",
  EN_PROGRESO: "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  CERRADO: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  CANCELADO: "bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
};

export function EstadoPlanBadge({ estado }: { estado: EstadoPlan }) {
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", ESTADO_STYLES[estado])}>
      {ESTADO_PLAN_LABEL[estado]}
    </span>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-full rounded bg-zinc-200 dark:bg-zinc-800" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-2 rounded bg-zinc-700 dark:bg-zinc-300" style={{ width: `${v}%` }} aria-hidden />
      </div>
      <span className="w-12 shrink-0 text-right text-xs tabular-nums text-zinc-600 dark:text-zinc-400">{v.toFixed(0)}%</span>
    </div>
  );
}
