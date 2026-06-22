import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Settings, Tag, TriangleAlert, Timer } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { ConfigTabs } from "@/components/configuracion/ConfigTabs";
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
    <div className="flex flex-col gap-6">
      <PageHeader icon={Settings} title="Configuración de tickets" description="Categorías, prioridades y políticas SLA. Códigos estables." />
      <ConfigTabs />
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard label="Categorías" value={categorias.length} icon={Tag} tono="azul" />
        <StatCard label="Prioridades" value={prioridades.length} icon={TriangleAlert} tono="ambar" />
        <StatCard label="Políticas SLA" value={slaPolicies.length} icon={Timer} tono="azul" />
      </section>
      <CategoriasTicketAdmin rows={categorias} />
      <PrioridadesAdmin rows={prioridades} />
      <SlaPoliciesAdmin rows={slaPolicies} categorias={catOpts} prioridades={priOpts} />
    </div>
  );
}
