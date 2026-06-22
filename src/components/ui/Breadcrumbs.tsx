import Link from "next/link";
import { ChevronRight } from "lucide-react";

export type Crumb = { label: string; href?: string };

/** Migas de pan accesibles para páginas de detalle. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Ruta de navegación" className="flex flex-wrap items-center gap-1 text-sm text-zinc-500">
      {items.map((item, i) => {
        const last = i === items.length - 1;
        return (
          <span key={`${item.label}-${i}`} className="inline-flex items-center gap-1">
            {item.href && !last ? (
              <Link href={item.href} className="hover:text-zinc-800 hover:underline dark:hover:text-zinc-200">{item.label}</Link>
            ) : (
              <span aria-current={last ? "page" : undefined} className={last ? "text-zinc-700 dark:text-zinc-300" : ""}>{item.label}</span>
            )}
            {!last ? <ChevronRight className="size-3.5" aria-hidden /> : null}
          </span>
        );
      })}
    </nav>
  );
}
