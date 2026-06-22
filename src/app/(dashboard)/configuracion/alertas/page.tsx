import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Bell, Settings } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { ConfigTabs } from "@/components/configuracion/ConfigTabs";
import { ReglasAlertaAdmin } from "@/components/configuracion/ReglasAlertaAdmin";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getReglasAlerta } from "@/modules/configuracion/services/alerta-config-service";

export const metadata: Metadata = { title: "Configuración de alertas | Sistema de Gestión de Colegios" };

export default async function ConfiguracionAlertasPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "configuracion.gestionar")) return <AccessDenied />;

  const reglas = await getReglasAlerta();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={Settings} title="Configuración de alertas" description="Parámetros operativos por tipo de alerta." />
      <ConfigTabs />
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Reglas de alerta" value={reglas.length} icon={Bell} tono="ambar" />
      </section>
      <ReglasAlertaAdmin rows={reglas} />
    </div>
  );
}
