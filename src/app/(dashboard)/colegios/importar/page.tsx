import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Upload } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { ImportarColegios } from "@/components/colegios/ImportarColegios";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = { title: "Importar colegios | Sistema de Gestión de Colegios" };

export default async function ImportarColegiosPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "colegios.importar")) return <AccessDenied />;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={Upload}
        title="Importación masiva de colegios"
        breadcrumbs={[{ label: "Colegios", href: "/colegios" }, { label: "Importar" }]}
      />

      <SectionCard title="Cómo funciona" description="Sube un archivo, revisa la vista previa y confirma la importación.">
        <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-zinc-600 dark:text-zinc-400">
          <li>Descarga la plantilla y complétala. La columna <span className="font-mono">codigo</span> es la clave estable: reimportar el mismo código no duplica.</li>
          <li>Cada colegio nuevo recibe automáticamente su plan de recuperación con sus inducciones oficiales.</li>
          <li>El asesor se resuelve por <span className="font-medium">username o correo</span>; debe estar activo, con rol de asesor y sin superar su máximo de colegios.</li>
          <li>La vista previa clasifica filas válidas, con advertencias y con errores; nada se inserta hasta que confirmas.</li>
        </ol>
      </SectionCard>

      <ImportarColegios />
    </div>
  );
}
