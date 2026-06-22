import { CalendarClock } from "lucide-react";

const DIA_MS = 86_400_000;

/**
 * Insignia de fecha límite con tono semántico y texto (no depende solo del color):
 * rojo "Vencida" si pasó y no está completa; ámbar si vence pronto; gris en otro caso.
 */
export function DeadlineBadge({ date, done = false, proximoDias = 3 }: { date: Date | null; done?: boolean; proximoDias?: number }) {
  if (!date) return <span className="text-xs text-zinc-400">—</span>;
  // Componente de servidor: la insignia es relativa al instante de render (no es estado de cliente).
  // eslint-disable-next-line react-hooks/purity
  const ahora = Date.now();
  const diffDias = Math.ceil((date.getTime() - ahora) / DIA_MS);
  const vencida = !done && date.getTime() < ahora;
  const proxima = !done && !vencida && diffDias <= proximoDias;

  const tono = vencida
    ? "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300"
    : proxima
      ? "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
      : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300";
  const fecha = date.toLocaleDateString("es");
  const texto = vencida ? `Vencida · ${fecha}` : proxima ? (diffDias <= 0 ? `Hoy · ${fecha}` : `En ${diffDias} día(s) · ${fecha}`) : fecha;

  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${tono}`}>
      <CalendarClock className="size-3.5" aria-hidden />
      {texto}
    </span>
  );
}
