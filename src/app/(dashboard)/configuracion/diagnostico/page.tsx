import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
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
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Configuración del diagnóstico</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Módulos, criterios, escala de calificaciones y rangos de salud. Los códigos son estables.
          </p>
        </div>
        <nav className="flex gap-3 text-sm">
          <Link href="/configuracion/recuperacion" className="text-zinc-600 underline dark:text-zinc-400">Recuperación</Link>
          <Link href="/configuracion/crm" className="text-zinc-600 underline dark:text-zinc-400">CRM</Link>
          <Link href="/configuracion/tickets" className="text-zinc-600 underline dark:text-zinc-400">Tickets</Link>
          <Link href="/dashboard" className="text-zinc-600 underline dark:text-zinc-400">Volver</Link>
        </nav>
      </div>

      <EscalaAdmin rows={calificaciones} />
      <ModulosAdmin rows={modulos} />
      <CriteriosAdmin rows={criterios} modulos={modulos} />
      <RangosAdmin rows={rangos} />
    </div>
  );
}
