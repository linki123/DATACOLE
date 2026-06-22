import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { NuevoTicketForm } from "@/components/tickets/NuevoTicketForm";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getCatalogosTicket, getColegiosParaTicket } from "@/modules/tickets/services/ticket-service";

export const metadata: Metadata = { title: "Nuevo ticket | Sistema de Gestión de Colegios" };

export default async function NuevoTicketPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "tickets.crear")) return <AccessDenied />;

  const sp = await searchParams;
  const colegioIdDefault = typeof sp.colegioId === "string" ? sp.colegioId : undefined;
  const [colegios, catalogos] = await Promise.all([getColegiosParaTicket(), getCatalogosTicket()]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Nuevo ticket</h1>
        <Link href="/tickets" className="text-sm text-zinc-600 underline dark:text-zinc-400">Volver</Link>
      </div>
      <NuevoTicketForm colegios={colegios} categorias={catalogos.categorias} prioridades={catalogos.prioridades} colegioIdDefault={colegioIdDefault} />
    </div>
  );
}
