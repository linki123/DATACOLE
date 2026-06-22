"use client";

import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { ColegioListItem } from "@/modules/colegios/types";

const columns: ColumnDef<ColegioListItem>[] = [
  {
    id: "codigo",
    header: "Código",
    enableSorting: false,
    cell: ({ row }) =>
      row.original.codigo ? (
        <span className="font-mono text-xs text-zinc-600 dark:text-zinc-400">{row.original.codigo}</span>
      ) : (
        <span className="text-zinc-400">—</span>
      ),
  },
  {
    accessorKey: "nombre",
    header: "Nombre",
    cell: ({ row }) => <span className="font-medium">{row.original.nombre}</span>,
  },
  {
    id: "estado",
    header: "Estado",
    enableSorting: false,
    cell: ({ row }) => row.original.estado?.nombre ?? "—",
  },
  { accessorKey: "ciudad", header: "Ciudad", cell: ({ row }) => row.original.ciudad ?? "—" },
  {
    accessorKey: "activo",
    header: "Activo",
    cell: ({ row }) => <StatusBadge active={row.original.activo} />,
  },
  {
    id: "acciones",
    header: "",
    enableSorting: false,
    cell: ({ row }) => (
      <Link href={`/colegios/${row.original.id}`} className="text-zinc-700 underline dark:text-zinc-300">
        Gestionar
      </Link>
    ),
  },
];

export function ColegiosTable({
  data,
  sort,
}: {
  data: ColegioListItem[];
  sort?: { id: string; desc: boolean };
}) {
  return (
    <DataTable
      columns={columns}
      data={data}
      sort={sort}
      emptyMessage="No hay colegios que coincidan con el filtro."
    />
  );
}
