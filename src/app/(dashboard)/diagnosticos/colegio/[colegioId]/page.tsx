import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ClipboardCheck, History } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { Alert } from "@/components/ui/Alert";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClasses } from "@/components/ui/Button";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { NivelBadge } from "@/components/diagnosticos/NivelBadge";
import { NotFoundError } from "@/lib/errors";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { crearBorradorAction } from "@/modules/diagnosticos/actions/diagnostico-actions";
import { getEntradaDiagnostico, type EntradaDiagnostico } from "@/modules/diagnosticos/services/diagnostico-service";

export const metadata: Metadata = { title: "Diagnóstico de uso | DATACOLE" };

/**
 * Pantalla de entrada del diagnóstico de un colegio. NO crea registros al visitarla:
 *  1. Si hay un borrador activo → lo abre directamente (continúa donde se quedó).
 *  2. Si no hay borrador → muestra el último finalizado y permite una nueva revisión.
 *  3. Si nunca hubo diagnóstico → permite realizar el primero.
 * La nueva revisión solo se crea al pulsar el botón (acción de servidor).
 */
export default async function DiagnosticoColegioEntryPage({ params, searchParams }: { params: Promise<{ colegioId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "diagnosticos.ver")) return <AccessDenied />;

  const { colegioId } = await params;
  let entrada: EntradaDiagnostico;
  try {
    entrada = await getEntradaDiagnostico(colegioId);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  // 1) Borrador activo → continuarlo sin perder datos (no se crea nada nuevo).
  if (entrada.borradorId && hasPermission(user, "diagnosticos.editar")) {
    redirect(`/diagnosticos/${entrada.borradorId}`);
  }

  const canCrear = hasPermission(user, "diagnosticos.crear");
  const ultimo = entrada.ultimoFinalizado;

  // Banner de éxito tras registrar una revisión (redirigido desde finalizarRevisionAction).
  const sp = await searchParams;
  const rev = Array.isArray(sp.rev) ? sp.rev[0] : sp.rev;
  const revMensaje =
    rev === "sincambios" || rev === "concambios"
      ? sp.dup === "1"
        ? "Revisión registrada. Este colegio ya había sido contabilizado en la meta de hoy."
        : `Revisión registrada. Colegios revisados hoy: ${Array.isArray(sp.n) ? sp.n[0] : sp.n ?? "—"} / ${(Array.isArray(sp.obj) ? sp.obj[0] : sp.obj) || "—"}.`
      : null;

  return (
    <div className="flex flex-col gap-6">
      {revMensaje ? <Alert variant="success">{revMensaje}</Alert> : null}
      <PageHeader
        icon={ClipboardCheck}
        title={`Diagnóstico de uso · ${entrada.colegioNombre}`}
        description="Evalúa la adopción tecnológica del colegio. Cada revisión parte de la anterior; solo cambias lo necesario."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href={`/diagnosticos/historial?colegioId=${entrada.colegioId}`} className={buttonClasses("secondary")}>
              <History className="size-4" aria-hidden /> Ver historial
            </Link>
            <Link href={`/colegios/${entrada.colegioId}?tab=diagnostico`} className="text-sm text-muted underline">Volver al colegio</Link>
          </div>
        }
      />

      {entrada.borradorId && !hasPermission(user, "diagnosticos.editar") ? (
        <SectionCard title="Borrador en curso" description="Existe un borrador de diagnóstico para este colegio.">
          <Link href={`/diagnosticos/${entrada.borradorId}`} className={buttonClasses("primary")}>Ver borrador</Link>
        </SectionCard>
      ) : null}

      {ultimo ? (
        <SectionCard
          title="Último diagnóstico finalizado"
          description={ultimo.fecha ? `Finalizado el ${ultimo.fecha.toLocaleDateString("es")}.` : "Diagnóstico finalizado."}
          actions={
            <Link href={`/diagnosticos/${ultimo.id}`} className={buttonClasses("secondary")}>Ver detalle</Link>
          }
        >
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <p className="text-xs uppercase text-muted">Adopción</p>
              <p className="text-2xl font-semibold text-foreground">{ultimo.porcentaje !== null ? `${ultimo.porcentaje.toFixed(2)}%` : "—"}</p>
            </div>
            <div>
              <p className="text-xs uppercase text-muted">Nivel</p>
              <div className="mt-1"><NivelBadge code={ultimo.nivelCode} nombre={ultimo.nivelNombre} /></div>
            </div>
            {canCrear ? (
              <div className="ml-auto">
                <ConfirmSubmit
                  action={crearBorradorAction}
                  hidden={{ colegioId: entrada.colegioId }}
                  label="Nueva revisión"
                  variant="default"
                  confirm={{ question: "¿Crear una nueva revisión a partir de la última?", confirmLabel: "Sí, crear revisión" }}
                />
              </div>
            ) : null}
          </div>
          <p className="text-xs text-muted">
            La nueva revisión copia las notas de esta última y aplica como sugerencia las mejoras vigentes por inducciones. Solo ajustas lo que cambió.
          </p>
        </SectionCard>
      ) : (
        <EmptyState
          icon={<ClipboardCheck className="size-8" />}
          title="Sin diagnósticos"
          description="Este colegio aún no tiene diagnósticos de uso. Crea el primero para evaluar su adopción tecnológica; los criterios inician sin evaluar."
          action={
            canCrear ? (
              <ConfirmSubmit action={crearBorradorAction} hidden={{ colegioId: entrada.colegioId }} label="Realizar primer diagnóstico" variant="default" />
            ) : undefined
          }
        />
      )}
    </div>
  );
}
