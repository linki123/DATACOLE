import type { CalendarEvent } from "@/modules/agenda/services/calendario-service";

export const OWNER_BARS = ["border-l-primary-500", "border-l-accent-500", "border-l-emerald-500", "border-l-fuchsia-500", "border-l-sky-500", "border-l-amber-500"];

/** Color del evento según tipo y estado (paleta DATACOLE). */
export function tonoEvento(ev: CalendarEvent): string {
  if (ev.estado === "REALIZADA") return "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200";
  if (ev.estado === "CANCELADA") return "bg-zinc-200 text-zinc-600 line-through dark:bg-zinc-800 dark:text-zinc-400";
  if (ev.estado === "VENCIDA") return "bg-red-100 text-red-900 dark:bg-red-950/40 dark:text-red-200";
  if (ev.kind === "reunion") return "bg-teal-100 text-teal-900 dark:bg-teal-950/40 dark:text-teal-200";
  return "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"; // pendiente
}
