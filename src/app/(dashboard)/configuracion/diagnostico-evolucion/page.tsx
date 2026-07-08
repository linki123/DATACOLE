import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { GitBranch } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { VinculoEvolucionForm, EliminarVinculoButton } from "@/components/diagnosticos/VinculoEvolucionForm";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getConfiguracionEvolucion } from "@/modules/diagnosticos/services/evolucion-config-service";

export const metadata: Metadata = { title: "Evolución del diagnóstico | DATACOLE" };

export default async function ConfigEvolucionPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "diagnosticos.evolucion.configurar")) return <AccessDenied />;
  const { criterios, inducciones } = await getConfiguracionEvolucion();
  const conVinculos = criterios.filter((c) => c.vinculos.length > 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={GitBranch} title="Evolución automática del diagnóstico" description="Vincula cada criterio con inducciones y define las condiciones que elevan su nota."
        actions={<Link href="/configuracion" className="text-sm text-muted underline">Volver</Link>} />

      <SectionCard title="Nuevo vínculo criterio ↔ inducción">
        <VinculoEvolucionForm criterios={criterios.map((c) => ({ id: c.criterioId, nombre: `${c.moduloNombre} · ${c.criterioNombre}` }))} inducciones={inducciones.map((i) => ({ id: i.id, nombre: i.nombre }))} />
      </SectionCard>

      <SectionCard title={`Vínculos configurados (${conVinculos.reduce((n, c) => n + c.vinculos.length, 0)})`}>
        {conVinculos.length === 0 ? (
          <EmptyState title="Sin vínculos" description="Aún no hay criterios vinculados a inducciones." />
        ) : (
          <ul className="flex flex-col gap-3">
            {conVinculos.map((c) =>
              c.vinculos.map((v) => (
                <li key={v.id} className="surface-card flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{c.moduloNombre} · {c.criterioNombre} → {v.induccionNombre}</p>
                    <p className="truncate text-xs text-muted">{v.reglas.map((r) => `${r.notaCode}: ${[r.requiereTareaIniciada && "tarea iniciada", r.requiereTareaCompleta && "tarea completa", r.requiereReunionRealizada && "reunión", r.requiereReporteCompleto && "reporte", r.requiereEvidencia && "evidencia", r.requiereConformidad && "conformidad"].filter(Boolean).join("+")}`).join(" · ")}</p>
                  </div>
                  <EliminarVinculoButton id={v.id} />
                </li>
              )),
            )}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
