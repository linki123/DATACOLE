import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Sliders } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { ConfigUsoForm } from "@/components/uso-modulos/ConfigUsoForm";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getConfiguracionUso } from "@/modules/uso-modulos/services/uso-modulo-service";

export const metadata: Metadata = { title: "Configuración · Uso de módulos | DATACOLE" };

export default async function ConfigUsoPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "uso_modulos.configurar")) return <AccessDenied />;
  const config = await getConfiguracionUso();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={Sliders} title="Configuración · Uso de módulos" description="Umbrales de análisis y límites de importación (los cambios no alteran periodos ya registrados)."
        actions={<Link href="/uso-modulos" className="text-sm text-muted underline">Volver</Link>} />
      <SectionCard title="Umbrales y límites">
        <ConfigUsoForm config={config} />
      </SectionCard>
    </div>
  );
}
