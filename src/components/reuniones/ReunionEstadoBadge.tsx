import { CalendarCheck, CalendarClock, CalendarX, CheckCircle2, RefreshCw, type LucideIcon } from "lucide-react";
import type { EstadoReunion } from "@/generated/prisma/client";
import type { Tono } from "@/lib/progress";
import { TONO_PILL } from "@/lib/ui/tono";

const MAP: Record<EstadoReunion, { label: string; tono: Tono; icon: LucideIcon }> = {
  PROGRAMADA: { label: "Programada", tono: "azul", icon: CalendarClock },
  CONFIRMADA: { label: "Confirmada", tono: "azul", icon: CalendarCheck },
  REALIZADA: { label: "Realizada", tono: "verde", icon: CheckCircle2 },
  CANCELADA: { label: "Cancelada", tono: "gris", icon: CalendarX },
  REPROGRAMADA: { label: "Reprogramada", tono: "ambar", icon: RefreshCw },
};

/** Badge de estado de reunión: color + icono + texto. */
export function ReunionEstadoBadge({ estado, vencida }: { estado: EstadoReunion; vencida?: boolean }) {
  const { label, tono, icon: Icon } = MAP[estado];
  const t: Tono = vencida ? "rojo" : tono;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${TONO_PILL[t]}`}>
      <Icon className="size-3.5" aria-hidden />
      {vencida ? "Vencida" : label}
    </span>
  );
}
