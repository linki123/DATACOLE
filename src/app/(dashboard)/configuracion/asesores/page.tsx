import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Settings } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { ConfigTabs } from "@/components/configuracion/ConfigTabs";
import { SemaforoConfigForm } from "@/components/configuracion/SemaforoConfigForm";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getSemaforoConfigAdmin } from "@/modules/configuracion/services/semaforo-config-service";

export const metadata: Metadata = { title: "Configuración de asesores | Sistema de Gestión de Colegios" };

export default async function ConfiguracionAsesoresPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "configuracion.gestionar")) return <AccessDenied />;

  const config = await getSemaforoConfigAdmin();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={Settings} title="Configuración de asesores" description="Umbrales del semáforo de carga de los asesores." />
      <ConfigTabs />
      <SectionCard title="Semáforo de carga" description="Porcentaje a partir del cual un asesor se considera próximo a su límite.">
        <SemaforoConfigForm umbralProximoPorcentaje={config.umbralProximoPorcentaje} />
      </SectionCard>
    </div>
  );
}
