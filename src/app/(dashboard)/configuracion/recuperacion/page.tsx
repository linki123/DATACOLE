import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ClipboardList, ListChecks, Settings } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { ConfigTabs } from "@/components/configuracion/ConfigTabs";
import { EstadosTareaAdmin } from "@/components/configuracion/EstadosTareaAdmin";
import { InduccionesAdmin } from "@/components/configuracion/InduccionesAdmin";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getRecuperacionConfig } from "@/modules/configuracion/services/recuperacion-config-service";

export const metadata: Metadata = { title: "Configuración de Ruta de Inducciones | Sistema de Gestión de Colegios" };

export default async function ConfiguracionRecuperacionPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "configuracion.gestionar")) return <AccessDenied />;

  const { inducciones, estadosTarea } = await getRecuperacionConfig();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={Settings}
        title="Configuración de Ruta de Inducciones"
        description="Catálogo de inducciones (con tareas plantilla) y estados de tarea. Códigos estables."
      />
      <ConfigTabs />
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Inducciones" value={inducciones.length} icon={ClipboardList} tono="azul" />
        <StatCard label="Estados de tarea" value={estadosTarea.length} icon={ListChecks} tono="azul" />
      </section>

      <InduccionesAdmin rows={inducciones} />
      <EstadosTareaAdmin rows={estadosTarea} />
    </div>
  );
}
