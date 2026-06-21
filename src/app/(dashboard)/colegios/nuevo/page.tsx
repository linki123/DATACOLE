import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { ColegioForm } from "@/components/colegios/ColegioForm";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { listActiveEstados } from "@/modules/configuracion/repositories/estado-repository";
import { createColegioAction } from "@/modules/colegios/actions/create-colegio";

export const metadata: Metadata = { title: "Nuevo colegio | Sistema de Gestión de Colegios" };

export default async function NuevoColegioPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "colegios.crear")) return <AccessDenied />;

  const estados = await listActiveEstados();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Nuevo colegio</h1>
        <Link href="/colegios" className="text-sm text-zinc-600 underline dark:text-zinc-400">Volver</Link>
      </div>
      <ColegioForm action={createColegioAction} estados={estados} submitLabel="Crear colegio" />
    </div>
  );
}
