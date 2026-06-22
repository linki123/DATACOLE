import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { DiagnosticoExecForm } from "@/components/diagnosticos/DiagnosticoExecForm";
import { NivelBadge } from "@/components/diagnosticos/NivelBadge";
import { NotFoundError } from "@/lib/errors";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { finalizarAction } from "@/modules/diagnosticos/actions/diagnostico-actions";
import { getDiagnosticoDetail } from "@/modules/diagnosticos/services/diagnostico-service";
import { getPlanActivoColegio } from "@/modules/recuperacion/services/plan-service";
import type { DiagnosticoDetail } from "@/modules/diagnosticos/types";

export const metadata: Metadata = { title: "Diagnóstico | Sistema de Gestión de Colegios" };

export default async function DiagnosticoPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "diagnosticos.ver")) return <AccessDenied />;

  const { id } = await params;
  let diag: DiagnosticoDetail;
  try {
    diag = await getDiagnosticoDetail(id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const esBorrador = diag.estado === "BORRADOR";
  const canEdit = hasPermission(user, "diagnosticos.editar");
  const canFinalizar = hasPermission(user, "diagnosticos.finalizar");
  // El plan existe desde que se registra el colegio (no depende del nivel ni de finalizar).
  const planActivo = hasPermission(user, "recuperacion.ver") ? await getPlanActivoColegio(diag.colegioId) : null;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Diagnóstico de {diag.colegioNombre}</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {esBorrador ? "Borrador" : "Finalizado"} · {diag.respondidos}/{diag.total} criterios
            {diag.resultado ? (
              <>
                {" · "}
                {diag.resultado.porcentaje.toFixed(2)}% <NivelBadge code={diag.resultado.nivelCode} nombre={diag.resultado.nivelNombre} />
              </>
            ) : null}
          </p>
        </div>
        <Link href={`/colegios/${diag.colegioId}`} className="text-sm text-zinc-600 underline dark:text-zinc-400">
          Volver al colegio
        </Link>
      </div>

      {esBorrador && canEdit ? (
        <>
          <DiagnosticoExecForm id={diag.id} detalles={diag.detalles} escala={diag.escala} />
          {canFinalizar ? (
            <section className="flex flex-col gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <h2 className="text-lg font-medium">Finalizar</h2>
              <p className="text-sm text-zinc-500">
                Guarda primero el borrador. Al finalizar se calcula el resultado en el servidor y el diagnóstico queda inmutable.
              </p>
              <ConfirmSubmit
                action={finalizarAction}
                hidden={{ id: diag.id }}
                label="Finalizar diagnóstico"
                variant="default"
                confirm={{ question: "¿Finalizar? No podrá editarse después.", confirmLabel: "Sí, finalizar" }}
                successMessage="Diagnóstico finalizado. Sus resultados quedan vinculados al plan de recuperación del colegio (que existe desde su registro)."
              />
            </section>
          ) : null}
        </>
      ) : (
        <FinalizadoDetalle diag={diag} />
      )}

      {planActivo ? (
        <section className="flex flex-col gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
          <h2 className="text-lg font-medium">Plan de recuperación</h2>
          <p className="text-sm text-emerald-800 dark:text-emerald-300">El colegio tiene un plan de recuperación con sus inducciones y reportes.</p>
          <Link href={`/recuperacion/${planActivo.id}`} className="text-sm font-medium text-emerald-800 underline dark:text-emerald-300">
            Ver el plan de recuperación →
          </Link>
        </section>
      ) : null}
    </div>
  );
}

function FinalizadoDetalle({ diag }: { diag: DiagnosticoDetail }) {
  return (
    <div className="flex flex-col gap-6">
      {diag.resultado ? (
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Metric label="Porcentaje" value={`${diag.resultado.porcentaje.toFixed(2)}%`} />
          <Metric label="Puntaje" value={`${diag.resultado.puntajeObtenido.toFixed(2)} / ${diag.resultado.puntajeMaximo.toFixed(2)}`} />
          <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
            <p className="text-xs uppercase text-zinc-500">Nivel</p>
            <div className="mt-1">
              <NivelBadge code={diag.resultado.nivelCode} nombre={diag.resultado.nivelNombre} />
            </div>
          </div>
        </section>
      ) : null}

      <section className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
            <tr>
              <th className="px-4 py-2">Módulo</th>
              <th className="px-4 py-2">Criterio</th>
              <th className="px-4 py-2">Peso</th>
              <th className="px-4 py-2">Calificación</th>
              <th className="px-4 py-2">Valor</th>
              <th className="px-4 py-2">Aporte</th>
            </tr>
          </thead>
          <tbody>
            {diag.detalles.map((d) => (
              <tr key={d.id} className="border-b border-zinc-100 dark:border-zinc-800/60">
                <td className="px-4 py-2">{d.moduloNombre}</td>
                <td className="px-4 py-2">{d.criterioNombre}</td>
                <td className="px-4 py-2">{d.pesoCriterio}</td>
                <td className="px-4 py-2">{d.calificacionEtiqueta ?? d.calificacionCode ?? "—"}</td>
                <td className="px-4 py-2">{d.valorCalificacion ?? "—"}</td>
                <td className="px-4 py-2">{d.aporte !== null ? d.aporte.toFixed(2) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="text-xs text-zinc-500">
        Este diagnóstico es un registro histórico inmutable: refleja la configuración vigente al finalizar.
      </p>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <p className="text-xs uppercase text-zinc-500">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}
