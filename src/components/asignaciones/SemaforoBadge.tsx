import type { NivelCarga } from "@/modules/asignaciones/semaforo";
import { cn } from "@/lib/utils";

const LABEL: Record<NivelCarga, string> = {
  disponible: "Disponible",
  proximo: "Próximo al límite",
  completo: "Completo",
};

const CLASS: Record<NivelCarga, string> = {
  disponible: "bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-400",
  proximo: "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400",
  completo: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400",
};

export function SemaforoBadge({ nivel }: { nivel: NivelCarga }) {
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", CLASS[nivel])}>
      {LABEL[nivel]}
    </span>
  );
}
