import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Activity, BarChart3, ListChecks, Settings, SlidersHorizontal } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { ConfigTabs } from "@/components/configuracion/ConfigTabs";
import { CriteriosAdmin } from "@/components/configuracion/CriteriosAdmin";
import { EscalaAdmin } from "@/components/configuracion/EscalaAdmin";
import { ModulosAdmin } from "@/components/configuracion/ModulosAdmin";
import { RangosAdmin } from "@/components/configuracion/RangosAdmin";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getDiagnosticoConfig } from "@/modules/configuracion/services/diagnostico-config-service";

export const metadata: Metadata = { title: "Configuración del diagnóstico | Sistema de Gestión de Colegios" };

export default async function ConfiguracionDiagnosticoPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "configuracion.gestionar")) return <AccessDenied />;

  const { calificaciones, modulos, criterios, rangos } = await getDiagnosticoConfig();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={Settings}
        title="Configuración del diagnóstico"
        description="Módulos, criterios, escala de calificaciones y rangos de salud. Los códigos son estables."
      />
      <ConfigTabs />
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Calificaciones" value={calificaciones.length} icon={SlidersHorizontal} tono="azul" />
        <StatCard label="Módulos" value={modulos.length} icon={Activity} tono="azul" />
        <StatCard label="Criterios" value={criterios.length} icon={ListChecks} tono="azul" />
        <StatCard label="Rangos de salud" value={rangos.length} icon={BarChart3} tono="verde" />
      </section>

      <EscalaAdmin rows={calificaciones} />
      <ModulosAdmin rows={modulos} />
      <CriteriosAdmin rows={criterios} modulos={modulos} />
      <RangosAdmin rows={rangos} />
    </div>
  );
}
