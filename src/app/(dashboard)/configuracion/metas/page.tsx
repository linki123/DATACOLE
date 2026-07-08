import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Target } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { ConfigTabs } from "@/components/configuracion/ConfigTabs";
import { MetasAdmin } from "@/components/configuracion/MetasAdmin";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getMetasConfig } from "@/modules/metas/services/meta-config-service";

export const metadata: Metadata = { title: "Configuración de metas | DATACOLE" };

export default async function ConfiguracionMetasPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "metas.configurar")) return <AccessDenied />;

  const { metas, metricas } = await getMetasConfig();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={Target}
        title="Configuración de metas"
        description="Define metas diarias, semanales y mensuales. Las fuentes provienen de un registro cerrado del sistema; no se escribe SQL."
      />
      <ConfigTabs />
      <SectionCard title="Metas" description="Objetivos, rangos, periodicidad y alcance. Modificar una meta no altera los periodos ya cerrados.">
        <MetasAdmin metas={metas} metricas={metricas} />
      </SectionCard>
    </div>
  );
}
