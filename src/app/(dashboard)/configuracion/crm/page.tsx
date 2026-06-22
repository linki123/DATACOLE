import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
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
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Configuración CRM</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Tipos de contacto y modalidades de reunión. Códigos estables.</p>
        </div>
        <nav className="flex gap-3 text-sm">
          <Link href="/configuracion/diagnostico" className="text-zinc-600 underline dark:text-zinc-400">Diagnóstico</Link>
          <Link href="/dashboard" className="text-zinc-600 underline dark:text-zinc-400">Volver</Link>
        </nav>
      </div>
      <TiposContactoAdmin rows={tiposContacto} />
      <ModalidadesAdmin rows={modalidades} />
    </div>
  );
}
