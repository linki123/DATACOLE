import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Video } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { EntregablesAdmin } from "@/components/entregables/EntregablesAdmin";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { listEntregables } from "@/modules/entregables/services/entregable-service";

export const metadata: Metadata = { title: "Entregables | DATACOLE" };

export default async function EntregablesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "entregables.ver")) return <AccessDenied />;

  const [items, modulos, colegios] = await Promise.all([
    listEntregables(),
    prisma.moduloDiagnostico.findMany({ where: { activo: true, deletedAt: null }, select: { id: true, nombre: true }, orderBy: { orden: "asc" } }),
    prisma.colegio.findMany({ where: { deletedAt: null }, select: { id: true, nombre: true }, orderBy: { nombre: "asc" }, take: 500 }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={Video}
        title="Entregables"
        description="Videos, manuales, guías y reportes. Cada creación o actualización real cuenta para las metas semanales."
      />
      <SectionCard title="Mis entregables" description="Registra el enlace o archivo; un mismo enlace no puede registrarse dos veces.">
        <EntregablesAdmin items={items} modulos={modulos} colegios={colegios} />
      </SectionCard>
    </div>
  );
}
