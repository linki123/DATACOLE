import { cn } from "@/lib/utils";

const STYLES: Record<string, string> = {
  EXCELENTE: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  BUENO: "bg-lime-100 text-lime-800 dark:bg-lime-950/40 dark:text-lime-300",
  REGULAR: "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  CRITICO: "bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300",
};

/** Insignia del nivel de salud del diagnóstico (según el `code` del rango). */
export function NivelBadge({ code, nombre }: { code: string | null; nombre: string | null }) {
  if (!code && !nombre) return <span className="text-xs text-zinc-500">—</span>;
  const cls = (code && STYLES[code]) || "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300";
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", cls)}>
      {nombre ?? code}
    </span>
  );
}
