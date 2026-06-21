"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { EmptyState } from "@/components/ui/EmptyState";

/**
 * Tabla reutilizable basada en TanStack Table en **modo manual**: el orden,
 * la paginación y el filtrado los resuelve el servidor. Aquí solo se definen
 * columnas, se renderizan filas y se ofrecen encabezados ordenables que
 * sincronizan `sort`/`dir` con la URL (y vuelven a la página 1).
 */
export function DataTable<T>({
  columns,
  data,
  sort,
  emptyMessage = "No hay registros que coincidan con el filtro.",
}: {
  columns: ColumnDef<T, unknown>[];
  data: T[];
  sort?: { id: string; desc: boolean };
  emptyMessage?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const sorting: SortingState = sort ? [{ id: sort.id, desc: sort.desc }] : [];

  // TanStack Table devuelve funciones no memoizables (advertencia del React Compiler);
  // su uso es seguro aquí porque el estado real (orden/página) vive en la URL/servidor.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    manualSorting: true,
    manualPagination: true,
    manualFiltering: true,
    getCoreRowModel: getCoreRowModel(),
    onSortingChange: (updater) => {
      const next = typeof updater === "function" ? updater(sorting) : updater;
      const params = new URLSearchParams(searchParams.toString());
      const first = next[0];
      if (first) {
        params.set("sort", first.id);
        params.set("dir", first.desc ? "desc" : "asc");
      } else {
        params.delete("sort");
        params.delete("dir");
      }
      params.delete("page"); // al cambiar el orden, volver a la página 1
      const qs = params.toString();
      router.push(qs ? `${pathname}?${qs}` : pathname);
    },
  });

  if (data.length === 0) {
    return <EmptyState title="Sin resultados" description={emptyMessage} />;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const canSort = header.column.getCanSort();
                const sorted = header.column.getIsSorted();
                return (
                  <th key={header.id} className="px-4 py-2">
                    {canSort ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex items-center gap-1 font-semibold uppercase hover:text-zinc-800 dark:hover:text-zinc-200"
                        aria-label={`Ordenar por ${String(header.column.columnDef.header)}`}
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        <span aria-hidden="true">{sorted === "asc" ? "▲" : sorted === "desc" ? "▼" : "↕"}</span>
                      </button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} className="border-b border-zinc-100 dark:border-zinc-800/60">
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id} className="px-4 py-2">
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
