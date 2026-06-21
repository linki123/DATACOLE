import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type NotFoundStateProps = {
  title?: string;
  description?: string;
  /** Acción opcional (p. ej. un enlace "Volver al inicio"). */
  action?: ReactNode;
  className?: string;
};

/** Estado específico para páginas inexistentes (error 404). */
export function NotFoundState({
  title = "Página no encontrada",
  description = "La página que buscas no existe o fue movida.",
  action,
  className,
}: NotFoundStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-6 py-16 text-center",
        className,
      )}
    >
      <p className="text-5xl font-bold tracking-tight text-zinc-300 dark:text-zinc-700">404</p>
      <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">{title}</h1>
      <p className="max-w-sm text-sm text-zinc-600 dark:text-zinc-400">{description}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
