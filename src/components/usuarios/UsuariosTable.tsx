"use client";

import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { UserListItem } from "@/modules/usuarios/types";

const columns: ColumnDef<UserListItem>[] = [
  {
    accessorKey: "username",
    header: "Usuario",
    cell: ({ row }) => <span className="font-medium">{row.original.username}</span>,
  },
  { accessorKey: "name", header: "Nombre" },
  { id: "role", header: "Rol", enableSorting: false, cell: ({ row }) => row.original.role.name },
  {
    accessorKey: "isActive",
    header: "Estado",
    cell: ({ row }) => <StatusBadge active={row.original.isActive} />,
  },
  {
    id: "acciones",
    header: "",
    enableSorting: false,
    cell: ({ row }) => (
      <Link href={`/usuarios/${row.original.id}`} className="text-zinc-700 underline dark:text-zinc-300">
        Gestionar
      </Link>
    ),
  },
];

export function UsuariosTable({
  data,
  sort,
}: {
  data: UserListItem[];
  sort?: { id: string; desc: boolean };
}) {
  return (
    <DataTable
      columns={columns}
      data={data}
      sort={sort}
      emptyMessage="No hay usuarios que coincidan con el filtro."
    />
  );
}
