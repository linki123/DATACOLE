import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Settings, Users, MessageSquare } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { ConfigTabs } from "@/components/configuracion/ConfigTabs";
import { ModalidadesAdmin } from "@/components/configuracion/ModalidadesAdmin";
import { TiposContactoAdmin } from "@/components/configuracion/TiposContactoAdmin";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getCrmConfig } from "@/modules/configuracion/services/crm-config-service";

export const metadata: Metadata = { title: "Configuración CRM | Sistema de Gestión de Colegios" };

export default async function ConfiguracionCrmPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "configuracion.gestionar")) return <AccessDenied />;

  const { tiposContacto, modalidades } = await getCrmConfig();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={Settings} title="Configuración CRM" description="Tipos de contacto y modalidades de reunión. Códigos estables." />
      <ConfigTabs />
      <section className="grid grid-cols-2 gap-3">
        <StatCard label="Tipos de contacto" value={tiposContacto.length} icon={Users} tono="azul" />
        <StatCard label="Modalidades de reunión" value={modalidades.length} icon={MessageSquare} tono="azul" />
      </section>
      <TiposContactoAdmin rows={tiposContacto} />
      <ModalidadesAdmin rows={modalidades} />
    </div>
  );
}
