import { cn } from "@/lib/utils";
import { ESTADO_TICKET_LABEL, type EstadoTicket } from "@/modules/tickets/estados";
import type { EstadoSla } from "@/modules/tickets/sla";

const ESTADO_STYLES: Record<EstadoTicket, string> = {
  ABIERTO: "bg-sky-100 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300",
  ASIGNADO: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300",
  EN_PROGRESO: "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  RESUELTO: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  CERRADO: "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  CANCELADO: "bg-zinc-200 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-500",
};

export function EstadoTicketBadge({ estado }: { estado: EstadoTicket }) {
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", ESTADO_STYLES[estado])}>{ESTADO_TICKET_LABEL[estado]}</span>;
}

const SLA_STYLES: Record<EstadoSla, string> = {
  EN_PLAZO: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  PROXIMO_A_VENCER: "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  VENCIDO: "bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300",
  CUMPLIDO: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  INCUMPLIDO: "bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300",
  NO_APLICA: "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-500",
};
const SLA_LABEL: Record<EstadoSla, string> = {
  EN_PLAZO: "En plazo",
  PROXIMO_A_VENCER: "Por vencer",
  VENCIDO: "Vencido",
  CUMPLIDO: "Cumplido",
  INCUMPLIDO: "Incumplido",
  NO_APLICA: "—",
};

export function SlaBadge({ estado }: { estado: EstadoSla }) {
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", SLA_STYLES[estado])}>{SLA_LABEL[estado]}</span>;
}
