import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type EmptyStateProps = {
  title: string;
  description?: string;
  icon?: ReactNode;
  /** Acción opcional (p. ej. un botón o enlace) provista por el consumidor. */
  action?: ReactNode;
  className?: string;
};

/** Estado vacío reutilizable para listados o secciones sin contenido. */
export function EmptyState({ title, description, icon, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-zinc-300 px-6 py-12 text-center dark:border-zinc-700",
        className,
      )}
    >
      {icon ? (
        <div aria-hidden="true" className="text-zinc-400 dark:text-zinc-500">
          {icon}
        </div>
      ) : null}
      <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">{title}</h2>
      {description ? (
        <p className="max-w-sm text-sm text-zinc-600 dark:text-zinc-400">{description}</p>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
