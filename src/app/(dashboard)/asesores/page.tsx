import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { AsesoresTable } from "@/components/asignaciones/AsesoresTable";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { parseSort } from "@/lib/sort";
import { ASESOR_SORT_FIELDS, getCargaAsesores } from "@/modules/asignaciones/services/asignacion-service";

export const metadata: Metadata = { title: "Asesores | Sistema de Gestión de Colegios" };

type SearchParams = { sort?: string; dir?: string };

export default async function AsesoresPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "asesores.ver")) return <AccessDenied />;

  const sp = await searchParams;
  const sort = parseSort(ASESOR_SORT_FIELDS, sp.sort, sp.dir);
  const cargas = await getCargaAsesores(sort);
  const tableSort = sort ? { id: sort.field, desc: sort.dir === "desc" } : undefined;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Asesores</h1>
      <AsesoresTable data={cargas} sort={tableSort} />
    </div>
  );
}
