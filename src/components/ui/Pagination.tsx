import Link from "next/link";
import { buildListUrl, type ListParamValue } from "@/lib/url";

const navClass =
  "rounded-md border border-zinc-300 px-3 py-1.5 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800";
const disabledClass = "rounded-md border border-zinc-200 px-3 py-1.5 text-zinc-400 dark:border-zinc-800";

/**
 * Paginación consistente que preserva filtros y orden en la URL. Server-rendered.
 */
export function Pagination({
  basePath,
  params,
  page,
  totalPages,
  hasPrevious,
  hasNext,
  total,
}: {
  basePath: string;
  params: Record<string, ListParamValue>;
  page: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
  total: number;
}) {
  return (
    <nav
      aria-label="Paginación"
      className="flex items-center justify-between text-sm text-zinc-600 dark:text-zinc-400"
    >
      <span>
        Página {page} de {Math.max(totalPages, 1)} · {total} registro(s)
      </span>
      <div className="flex gap-2">
        {hasPrevious ? (
          <Link href={buildListUrl(basePath, { ...params, page: page - 1 })} className={navClass}>
            Anterior
          </Link>
        ) : (
          <span className={disabledClass} aria-disabled="true">Anterior</span>
        )}
        {hasNext ? (
          <Link href={buildListUrl(basePath, { ...params, page: page + 1 })} className={navClass}>
            Siguiente
          </Link>
        ) : (
          <span className={disabledClass} aria-disabled="true">Siguiente</span>
        )}
      </div>
    </nav>
  );
}
