import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { ConfigTabs } from "@/components/configuracion/ConfigTabs";
import { RolesAdmin } from "@/components/configuracion/RolesAdmin";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getRolesAdmin } from "@/modules/rbac/services/role-service";

export const metadata: Metadata = { title: "Roles y permisos | Sistema de Gestión de Colegios" };

export default async function ConfiguracionRolesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "permisos.gestionar")) return <AccessDenied />;

  const { roles, permisos } = await getRolesAdmin();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={ShieldCheck}
        title="Roles y permisos"
        breadcrumbs={[{ label: "Configuración", href: "/configuracion/colegios" }, { label: "Roles y permisos" }]}
      />
      <ConfigTabs />
      <SectionCard
        title="Asignar permisos por rol"
        description="Marca los permisos de cada rol. La autorización se verifica siempre en el servidor; los cambios aplican en la siguiente solicitud."
      >
        <RolesAdmin roles={roles} permisos={permisos} />
      </SectionCard>
    </div>
  );
}
