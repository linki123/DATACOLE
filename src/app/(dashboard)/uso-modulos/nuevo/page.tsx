import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BarChart3 } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { RegistroUsoForm } from "@/components/uso-modulos/UsoModulosForms";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getOpcionesUso } from "@/modules/uso-modulos/services/uso-modulo-service";

export const metadata: Metadata = { title: "Registrar uso | DATACOLE" };

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v ?? "").trim();
}

export default async function NuevoUsoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "uso_modulos.registrar")) return <AccessDenied />;
  const sp = await searchParams;
  const opciones = await getOpcionesUso();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={BarChart3} title="Registrar uso de módulo" description="Si ya existe colegio + módulo + periodo, se actualiza (sin duplicar)."
        actions={<Link href="/uso-modulos" className="text-sm text-muted underline">Volver</Link>} />
      <SectionCard title="Datos del periodo">
        <RegistroUsoForm colegios={opciones.colegios} modulos={opciones.modulos} preselectColegioId={one(sp.colegioId) || undefined} />
      </SectionCard>
    </div>
  );
}
