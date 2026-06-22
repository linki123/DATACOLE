import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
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
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Configuración de alertas</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Parámetros operativos por tipo de alerta.</p>
        </div>
        <nav className="flex gap-3 text-sm">
          <Link href="/configuracion/diagnostico" className="text-zinc-600 underline dark:text-zinc-400">Diagnóstico</Link>
          <Link href="/configuracion/tickets" className="text-zinc-600 underline dark:text-zinc-400">Tickets</Link>
          <Link href="/dashboard" className="text-zinc-600 underline dark:text-zinc-400">Volver</Link>
        </nav>
      </div>
      <ReglasAlertaAdmin rows={reglas} />
    </div>
  );
}
