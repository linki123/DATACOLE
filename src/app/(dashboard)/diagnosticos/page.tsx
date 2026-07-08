import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ClipboardCheck, History } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { buttonClasses } from "@/components/ui/Button";
import { DiagnosticoHubPicker } from "@/components/diagnosticos/DiagnosticoHubPicker";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getDiagnosticoFiltrosOpciones } from "@/modules/diagnosticos/services/diagnostico-service";

export const metadata: Metadata = { title: "Diagnóstico de uso | DATACOLE" };

export default async function DiagnosticosHubPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "diagnosticos.ver")) return <AccessDenied />;

  const opciones = await getDiagnosticoFiltrosOpciones();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={ClipboardCheck}
        title="Diagnóstico de uso"
        description="Evalúa la adopción tecnológica de cada colegio y revisa cómo evoluciona en el tiempo."
        actions={
          <Link href="/diagnosticos/historial" className={buttonClasses("secondary")}>
            <History className="size-4" aria-hidden /> Historial
          </Link>
        }
      />

      <SectionCard title="Abrir el diagnóstico de un colegio" description="Continúa un borrador, inicia una nueva revisión o revisa el historial.">
        <DiagnosticoHubPicker colegios={opciones.colegios} />
      </SectionCard>

      <p className="text-xs text-muted">
        El diagnóstico también se abre desde la ficha de cada colegio, en la pestaña <span className="font-medium text-foreground">Diagnóstico</span>.
      </p>
    </div>
  );
}
