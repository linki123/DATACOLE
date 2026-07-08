import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Upload } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { ImportarUsoWizard } from "@/components/uso-modulos/UsoModulosForms";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = { title: "Importar uso de módulos | DATACOLE" };

export default async function ImportarUsoPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "uso_modulos.importar")) return <AccessDenied />;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={Upload} title="Importar uso de módulos" description="Adjunta un archivo, revisa la vista previa y confirma. La reimportación actualiza (no duplica)."
        actions={<Link href="/uso-modulos/plantilla" prefetch={false} className="text-sm text-primary-700 underline dark:text-primary-300">Descargar plantilla</Link>} />
      <SectionCard title="Carga Excel / CSV">
        <p className="mb-3 text-xs text-muted">Identidad: colegio + módulo + periodo. Columnas: codigo_colegio, codigo_modulo, periodo (YYYY-MM), cantidad_uso, porcentaje_uso, usuarios_activos, total_usuarios, observacion. No se ejecutan fórmulas ni macros.</p>
        <ImportarUsoWizard />
      </SectionCard>
    </div>
  );
}
