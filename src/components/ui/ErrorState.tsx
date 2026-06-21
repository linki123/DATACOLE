import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type ErrorStateProps = {
  title?: string;
  description?: string;
  /** Acción opcional (p. ej. un botón "Reintentar") provista por el consumidor. */
  action?: ReactNode;
  className?: string;
};

/**
 * Estado de error reutilizable y presentacional. No contiene interactividad
 * propia: la acción (reintentar, etc.) se inyecta vía `action` desde un
 * componente cliente (p. ej. `app/error.tsx`).
 */
export function ErrorState({
  title = "Algo salió mal",
  description = "Ocurrió un error inesperado. Vuelve a intentarlo.",
  action,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-lg border border-red-200 bg-red-50 px-6 py-12 text-center dark:border-red-900/50 dark:bg-red-950/30",
        className,
      )}
    >
      <h2 className="text-base font-semibold text-red-700 dark:text-red-300">{title}</h2>
      <p className="max-w-sm text-sm text-red-600 dark:text-red-400">{description}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
