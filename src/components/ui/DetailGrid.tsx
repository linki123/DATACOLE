import type { ReactNode } from "react";

export type DetailItem = { label: string; value: ReactNode; full?: boolean };

/**
 * Rejilla de información de SOLO LECTURA (label → valor) con fondo neutro, para
 * distinguir lo informativo de lo editable. Responsive (1→2→3 columnas).
 */
export function DetailGrid({ items, cols = 3 }: { items: DetailItem[]; cols?: 2 | 3 }) {
  const gridCols = cols === 2 ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3";
  return (
    <dl className={`grid grid-cols-1 gap-3 ${gridCols}`}>
      {items.map((it, i) => (
        <div key={i} className={`rounded-md bg-surface-muted/40 px-3 py-2 ${it.full ? "sm:col-span-2 lg:col-span-3" : ""}`}>
          <dt className="text-xs uppercase tracking-wide text-muted">{it.label}</dt>
          <dd className="mt-0.5 text-sm text-foreground">{it.value || <span className="text-muted">—</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
