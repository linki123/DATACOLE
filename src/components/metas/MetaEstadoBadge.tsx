import { CircleCheck, CircleDashed, CircleX, Clock, Minus, TriangleAlert, type LucideIcon } from "lucide-react";
import type { Tono } from "@/lib/progress";
import { TONO_PILL } from "@/lib/ui/tono";
import type { EstadoMeta } from "@/modules/metas/types";

const MAP: Record<EstadoMeta, { label: string; tono: Tono; icon: LucideIcon }> = {
  CUMPLIDA: { label: "Cumplida", tono: "verde", icon: CircleCheck },
  EN_PROGRESO: { label: "En progreso", tono: "ambar", icon: Clock },
  EN_RIESGO: { label: "En riesgo", tono: "ambar", icon: TriangleAlert },
  NO_CUMPLIDA: { label: "No cumplida", tono: "rojo", icon: CircleX },
  SIN_DATOS: { label: "Sin datos", tono: "gris", icon: CircleDashed },
  NO_APLICA: { label: "No aplica", tono: "gris", icon: Minus },
};

/** Badge de estado de meta: color + icono + texto (no depende solo del color). */
export function MetaEstadoBadge({ estado, porcentaje }: { estado: EstadoMeta; porcentaje?: number | null }) {
  const { label, tono, icon: Icon } = MAP[estado];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${TONO_PILL[tono]}`}>
      <Icon className="size-3.5" aria-hidden />
      <span>{label}</span>
      {porcentaje !== null && porcentaje !== undefined ? <span className="tabular-nums opacity-80">· {porcentaje}%</span> : null}
    </span>
  );
}
