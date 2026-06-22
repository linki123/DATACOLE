import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Building2, Settings } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { ConfigTabs } from "@/components/configuracion/ConfigTabs";
import { EstadoColegioAdmin } from "@/components/configuracion/EstadoColegioAdmin";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { listEstadosColegio } from "@/modules/configuracion/services/estado-colegio-service";

export const metadata: Metadata = { title: "Estados de colegio | Sistema de Gestión de Colegios" };

export default async function ConfiguracionColegiosPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "configuracion.gestionar")) return <AccessDenied />;

  const rows = await listEstadosColegio();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={Settings} title="Estados de colegio" description="Etapas operativas del colegio (distintas de «activo» técnico)." />
      <ConfigTabs />
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Estados definidos" value={rows.length} icon={Building2} tono="azul" />
      </section>
      <EstadoColegioAdmin rows={rows} />
    </div>
  );
}
