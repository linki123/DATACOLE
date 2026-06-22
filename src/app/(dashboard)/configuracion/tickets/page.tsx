import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { CategoriasTicketAdmin, PrioridadesAdmin, SlaPoliciesAdmin } from "@/components/configuracion/TicketsConfigAdmin";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getTicketConfig } from "@/modules/configuracion/services/ticket-config-service";

export const metadata: Metadata = { title: "Configuración de tickets | Sistema de Gestión de Colegios" };

export default async function ConfiguracionTicketsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "configuracion.gestionar")) return <AccessDenied />;

  const { categorias, prioridades, slaPolicies } = await getTicketConfig();
  const catOpts = categorias.filter((c) => c.activo).map((c) => ({ id: c.id, nombre: c.nombre }));
  const priOpts = prioridades.filter((p) => p.activo).map((p) => ({ id: p.id, nombre: p.nombre }));

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Configuración de tickets</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Categorías, prioridades y políticas SLA. Códigos estables.</p>
        </div>
        <nav className="flex gap-3 text-sm">
          <Link href="/configuracion/diagnostico" className="text-zinc-600 underline dark:text-zinc-400">Diagnóstico</Link>
          <Link href="/configuracion/crm" className="text-zinc-600 underline dark:text-zinc-400">CRM</Link>
          <Link href="/dashboard" className="text-zinc-600 underline dark:text-zinc-400">Volver</Link>
        </nav>
      </div>
      <CategoriasTicketAdmin rows={categorias} />
      <PrioridadesAdmin rows={prioridades} />
      <SlaPoliciesAdmin rows={slaPolicies} categorias={catOpts} prioridades={priOpts} />
    </div>
  );
}
