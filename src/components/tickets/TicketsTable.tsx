"use client";

import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/ui/DataTable";
import { EstadoTicketBadge, SlaBadge } from "@/components/tickets/TicketBadges";
import type { TicketListItem } from "@/modules/tickets/types";

const columns: ColumnDef<TicketListItem, unknown>[] = [
  {
    id: "asunto",
    header: "Asunto",
    enableSorting: false,
    cell: ({ row }) => (
      <Link href={`/tickets/${row.original.id}`} className="font-medium underline">
        {row.original.asunto}
      </Link>
    ),
  },
  { id: "colegio", header: "Colegio", enableSorting: false, cell: ({ row }) => row.original.colegioNombre },
  { id: "estado", header: "Estado", enableSorting: false, cell: ({ row }) => <EstadoTicketBadge estado={row.original.estado} /> },
  { id: "prioridad", header: "Prioridad", enableSorting: false, cell: ({ row }) => row.original.prioridadNombre ?? "—" },
  { id: "asignado", header: "Responsable", enableSorting: false, cell: ({ row }) => row.original.asignadoNombre ?? "—" },
  { id: "sla", header: "SLA", enableSorting: false, cell: ({ row }) => <SlaBadge estado={row.original.slaResolucion} /> },
  {
    id: "fechaLimite",
    header: "Límite",
    enableSorting: false,
    cell: ({ row }) => <span className="text-xs text-zinc-500">{row.original.fechaLimite.toLocaleString("es")}</span>,
  },
];

export function TicketsTable({ items }: { items: TicketListItem[] }) {
  return <DataTable columns={columns} data={items} emptyMessage="No hay tickets que coincidan con el filtro." />;
}
