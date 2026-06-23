"use client";

import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type TabItem = { id: string; label: string; content: ReactNode };

/**
 * Pestañas accesibles (rol tablist/tab/tabpanel) con navegación por teclado y
 * estado local. Solo presentación; no toca lógica de negocio.
 */
export function Tabs({ items, defaultId, className }: { items: TabItem[]; defaultId?: string; className?: string }) {
  const [active, setActive] = useState(defaultId ?? items[0]?.id);
  const base = useId();

  function onKey(e: React.KeyboardEvent, index: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = e.key === "ArrowRight" ? (index + 1) % items.length : (index - 1 + items.length) % items.length;
    setActive(items[next].id);
    document.getElementById(`${base}-tab-${items[next].id}`)?.focus();
  }

  return (
    <div className={className}>
      <div role="tablist" aria-label="Secciones" className="flex flex-wrap gap-1 border-b border-app-border">
        {items.map((t, i) => {
          const selected = t.id === active;
          return (
            <button
              key={t.id}
              id={`${base}-tab-${t.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`${base}-panel-${t.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(t.id)}
              onKeyDown={(e) => onKey(e, i)}
              className={cn(
                "-mb-px rounded-t-md border-b-2 px-3 py-2 text-sm transition-colors focus-ring",
                selected ? "border-primary-600 font-medium text-primary-700 dark:text-primary-300" : "border-transparent text-muted hover:text-foreground",
              )}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      {items.map((t) => (
        <div
          key={t.id}
          id={`${base}-panel-${t.id}`}
          role="tabpanel"
          aria-labelledby={`${base}-tab-${t.id}`}
          hidden={t.id !== active}
          className="pt-4"
        >
          {t.id === active ? t.content : null}
        </div>
      ))}
    </div>
  );
}
