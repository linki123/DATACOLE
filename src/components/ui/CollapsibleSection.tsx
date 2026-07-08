import { ChevronDown } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Sección colapsable (divulgación progresiva). Usa <details>/<summary> nativo:
 * funciona sin JS, es accesible por teclado y respeta `prefers-reduced-motion`.
 * Por defecto cerrada (la información secundaria no satura la vista principal).
 */
export function CollapsibleSection({
  title,
  description,
  icon: Icon,
  defaultOpen = false,
  badge,
  children,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  defaultOpen?: boolean;
  badge?: ReactNode;
  children: ReactNode;
}) {
  return (
    <details open={defaultOpen} className="group surface-card overflow-hidden p-0">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 focus-ring [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-center gap-2">
          {Icon ? <Icon className="size-4 shrink-0 text-primary-600" aria-hidden /> : null}
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-foreground">{title}</span>
            {description ? <span className="block truncate text-xs text-muted">{description}</span> : null}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {badge}
          <ChevronDown className="size-4 text-muted transition-transform duration-200 motion-reduce:transition-none group-open:rotate-180" aria-hidden />
        </span>
      </summary>
      <div className="border-t border-app-border px-4 py-3">{children}</div>
    </details>
  );
}
