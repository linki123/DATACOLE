"use client";

import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/ui/DataTable";
import { SemaforoBadge } from "@/components/asignaciones/SemaforoBadge";
import type { CargaAsesor } from "@/modules/asignaciones/types";

const columns: ColumnDef<CargaAsesor>[] = [
  {
    accessorKey: "name",
    header: "Asesor",
    cell: ({ row }) => (
      <span>
        <span className="font-medium">{row.original.name}</span>{" "}
        <span className="text-zinc-500">@{row.original.username}</span>
      </span>
    ),
  },
  {
    id: "usados",
    header: "Carga",
    cell: ({ row }) => `${row.original.usados}/${row.original.max}`,
  },
  {
    id: "semaforo",
    header: "Semáforo",
    enableSorting: false,
    cell: ({ row }) => <SemaforoBadge nivel={row.original.nivel} />,
  },
  {
    id: "acciones",
    header: "",
    enableSorting: false,
    cell: ({ row }) => (
      <Link
        href={`/asesores/${row.original.asesorProfileId}`}
        className="text-zinc-700 underline dark:text-zinc-300"
      >
        Gestionar
      </Link>
    ),
  },
];

export function AsesoresTable({
  data,
  sort,
}: {
  data: CargaAsesor[];
  sort?: { id: string; desc: boolean };
}) {
  return (
    <DataTable columns={columns} data={data} sort={sort} emptyMessage="No hay asesores activos." />
  );
}
