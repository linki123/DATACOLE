import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type AccessDeniedProps = {
  title?: string;
  description?: string;
  /** Acción opcional (p. ej. un enlace de regreso). */
  action?: ReactNode;
  className?: string;
};

/**
 * Estado de "permisos insuficientes" (403). Componente reutilizable; su uso
 * real (autorización en servidor) se conecta a partir de la Fase 2.
 * Ver ARCHITECTURE.md §10 (autorización en servidor).
 */
export function AccessDenied({
  title = "Acceso denegado",
  description = "No tienes permisos para ver este contenido.",
  action,
  className,
}: AccessDeniedProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-6 py-12 text-center dark:border-amber-900/50 dark:bg-amber-950/30",
        className,
      )}
    >
      <h2 className="text-base font-semibold text-amber-700 dark:text-amber-300">{title}</h2>
      <p className="max-w-sm text-sm text-amber-700 dark:text-amber-400">{description}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
