import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { EstadosTareaAdmin } from "@/components/configuracion/EstadosTareaAdmin";
import { InduccionesAdmin } from "@/components/configuracion/InduccionesAdmin";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getRecuperacionConfig } from "@/modules/configuracion/services/recuperacion-config-service";

export const metadata: Metadata = { title: "Configuración de recuperación | Sistema de Gestión de Colegios" };

export default async function ConfiguracionRecuperacionPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "configuracion.gestionar")) return <AccessDenied />;

  const { inducciones, estadosTarea } = await getRecuperacionConfig();

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Configuración de recuperación</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Catálogo de inducciones (con tareas plantilla) y estados de tarea. Códigos estables.
          </p>
        </div>
        <nav className="flex gap-3 text-sm">
          <Link href="/configuracion/diagnostico" className="text-zinc-600 underline dark:text-zinc-400">Diagnóstico</Link>
          <Link href="/dashboard" className="text-zinc-600 underline dark:text-zinc-400">Volver</Link>
        </nav>
      </div>

      <InduccionesAdmin rows={inducciones} />
      <EstadosTareaAdmin rows={estadosTarea} />
    </div>
  );
}
