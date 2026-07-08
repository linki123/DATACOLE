import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Gauge } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { ConfigTabs } from "@/components/configuracion/ConfigTabs";
import { UmbralForm } from "@/components/cumplimiento/UmbralForm";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getConfiguracionCumplimiento } from "@/modules/cumplimiento/services/cumplimiento-service";

export const metadata: Metadata = { title: "Cumplimiento diario | DATACOLE" };

export default async function ConfiguracionCumplimientoPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "cumplimiento.configurar")) return <AccessDenied />;

  const { umbralDiario } = await getConfiguracionCumplimiento();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={Gauge} title="Cumplimiento diario" description="Umbral de reuniones realizadas que califica la jornada como «Bueno»." />
      <ConfigTabs />
      <SectionCard title="Umbral diario" description="Cuenta solo reuniones marcadas como realizadas (hora de Lima). Aplica a todos los asesores.">
        <UmbralForm umbralDiario={umbralDiario} />
      </SectionCard>
    </div>
  );
}
