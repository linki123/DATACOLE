import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { NivelBadge } from "@/components/diagnosticos/NivelBadge";
import { AgregarInduccionForm } from "@/components/recuperacion/AgregarInduccionForm";
import { AvanceForm } from "@/components/recuperacion/AvanceForm";
import { EstadoPlanBadge, ProgressBar } from "@/components/recuperacion/PlanBadges";
import { EvidenciaUploader } from "@/components/recuperacion/EvidenciaUploader";
import { PlanEditForm } from "@/components/recuperacion/PlanEditForm";
import { TareaForm } from "@/components/recuperacion/TareaForm";
import { NotFoundError } from "@/lib/errors";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { eliminarEvidenciaAction } from "@/modules/evidencias/actions/evidencia-actions";
import {
  actualizarTareaAction,
  cambiarEstadoAction,
  crearTareaAction,
  quitarInduccionAction,
  quitarTareaAction,
} from "@/modules/recuperacion/actions/plan-actions";
import { puedeTransicionar, type EstadoPlan } from "@/modules/recuperacion/estados";
import { getCatalogosParaPlan, getPlanDetail, getResponsablesDisponibles } from "@/modules/recuperacion/services/plan-service";
import type { EvidenciaItem, PlanDetail } from "@/modules/recuperacion/types";

export const metadata: Metadata = { title: "Plan de recuperación | Sistema de Gestión de Colegios" };

export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "recuperacion.ver")) return <AccessDenied />;

  const { id } = await params;
  let plan: PlanDetail;
  try {
    plan = await getPlanDetail(id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const canEdit = hasPermission(user, "recuperacion.editar");
  const canCerrar = hasPermission(user, "recuperacion.cerrar");
  const canEvid = hasPermission(user, "evidencias.gestionar");
  const [{ estados, inducciones }, usuarios] = await Promise.all([
    getCatalogosParaPlan(),
    getResponsablesDisponibles(),
  ]);

  // Transiciones de estado disponibles según permiso.
  const candidatas: { estado: EstadoPlan; label: string; allowed: boolean }[] = [
    { estado: "EN_PROGRESO", label: "Marcar en progreso", allowed: canEdit },
    { estado: "CERRADO", label: "Cerrar plan", allowed: canCerrar },
    { estado: "CANCELADO", label: "Cancelar plan", allowed: canCerrar },
  ];
  const transiciones = candidatas.filter((t) => t.allowed && puedeTransicionar(plan.estado, t.estado));

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Plan de recuperación · {plan.colegioNombre}</h1>
          <p className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
            <EstadoPlanBadge estado={plan.estado} /> Diagnóstico:{" "}
            <NivelBadge code={plan.diagnosticoNivelCode} nombre={plan.diagnosticoNivelNombre} />
            <Link href={`/diagnosticos/${plan.diagnosticoId}`} className="underline">ver diagnóstico</Link>
          </p>
        </div>
        <Link href={`/colegios/${plan.colegioId}`} className="text-sm text-zinc-600 underline dark:text-zinc-400">Volver al colegio</Link>
      </div>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Progreso del plan</h2>
        <ProgressBar value={plan.progreso} />
        {plan.responsableNombre ? <p className="text-sm text-zinc-600 dark:text-zinc-400">Responsable: {plan.responsableNombre}</p> : null}
      </section>

      {transiciones.length > 0 ? (
        <section className="flex flex-wrap items-center gap-3">
          {transiciones.map((t) => (
            <ConfirmSubmit
              key={t.estado}
              action={cambiarEstadoAction}
              hidden={{ id: plan.id, estado: t.estado }}
              label={t.label}
              variant={t.estado === "CANCELADO" ? "danger" : "default"}
              confirm={{ question: `¿${t.label}?`, confirmLabel: "Confirmar" }}
            />
          ))}
        </section>
      ) : null}

      {canEdit ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Datos del plan</h2>
          <PlanEditForm plan={plan} usuarios={usuarios} />
        </section>
      ) : null}

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">Inducciones y tareas</h2>
        </div>
        {canEdit ? <AgregarInduccionForm planId={plan.id} inducciones={inducciones} /> : null}

        {plan.inducciones.length === 0 ? (
          <p className="text-sm text-zinc-500">Aún no hay inducciones en este plan.</p>
        ) : (
          plan.inducciones.map((ind) => (
            <div key={ind.id} className="flex flex-col gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-medium">{ind.nombre}</h3>
                {canEdit ? (
                  <ConfirmSubmit
                    action={quitarInduccionAction}
                    hidden={{ planInduccionId: ind.id, planId: plan.id }}
                    label="Quitar inducción"
                    variant="danger"
                    confirm={{ question: "¿Quitar esta inducción y sus tareas?", confirmLabel: "Sí, quitar" }}
                  />
                ) : null}
              </div>
              <ProgressBar value={ind.progreso} />

              {ind.tareas.length === 0 ? <p className="text-sm text-zinc-500">Sin tareas.</p> : null}
              {ind.tareas.map((t) => (
                <details key={t.id} className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
                  <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-medium">{t.titulo}</span>
                    <span className="flex items-center gap-2 text-xs text-zinc-500">
                      avance {t.avance}% · {t.estadoTareaNombre ?? "sin estado"}
                      {t.responsableNombre ? ` · ${t.responsableNombre}` : ""}
                    </span>
                  </summary>
                  <div className="mt-3 flex flex-col gap-3">
                    {canEdit ? <AvanceForm planId={plan.id} tareaId={t.id} avance={t.avance} /> : null}
                    {canEdit ? (
                      <TareaForm
                        action={actualizarTareaAction}
                        planId={plan.id}
                        tarea={t}
                        estados={estados}
                        usuarios={usuarios}
                        submitLabel="Guardar tarea"
                      />
                    ) : (
                      <TareaReadOnly tarea={t} />
                    )}
                    <Evidencias evidencias={t.evidencias} planId={plan.id} tareaId={t.id} canEvid={canEvid} />
                    {canEdit ? (
                      <ConfirmSubmit
                        action={quitarTareaAction}
                        hidden={{ tareaId: t.id, planId: plan.id }}
                        label="Eliminar tarea"
                        variant="danger"
                        confirm={{ question: "¿Eliminar esta tarea?", confirmLabel: "Sí, eliminar" }}
                      />
                    ) : null}
                  </div>
                </details>
              ))}

              {canEdit ? (
                <details className="rounded-md border border-dashed border-zinc-300 p-3 dark:border-zinc-700">
                  <summary className="cursor-pointer text-sm font-medium">Agregar tarea</summary>
                  <div className="mt-3">
                    <TareaForm
                      action={crearTareaAction}
                      planId={plan.id}
                      planInduccionId={ind.id}
                      estados={estados}
                      usuarios={usuarios}
                      submitLabel="Crear tarea"
                    />
                  </div>
                </details>
              ) : null}
            </div>
          ))
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Evidencias del plan</h2>
        <Evidencias evidencias={plan.evidenciasPlan} planId={plan.id} canEvid={canEvid} />
      </section>
    </div>
  );
}

function TareaReadOnly({ tarea }: { tarea: PlanDetail["inducciones"][number]["tareas"][number] }) {
  return (
    <dl className="grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
      {tarea.proximaAccion ? <Info label="Próxima acción" value={tarea.proximaAccion} /> : null}
      {tarea.acuerdos ? <Info label="Acuerdos" value={tarea.acuerdos} /> : null}
      {tarea.descripcion ? <Info label="Descripción" value={tarea.descripcion} /> : null}
      {tarea.observaciones ? <Info label="Observaciones" value={tarea.observaciones} /> : null}
    </dl>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase text-zinc-500">{label}</dt>
      <dd className="text-zinc-700 dark:text-zinc-300">{value}</dd>
    </div>
  );
}

function Evidencias({
  evidencias,
  planId,
  tareaId,
  canEvid,
}: {
  evidencias: EvidenciaItem[];
  planId: string;
  tareaId?: string;
  canEvid: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      {evidencias.length === 0 ? (
        <p className="text-xs text-zinc-500">Sin evidencias.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {evidencias.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <a href={`/api/evidencias/${e.id}`} className="underline" target="_blank" rel="noopener noreferrer">
                {e.nombre}
              </a>
              <span className="flex items-center gap-2 text-xs text-zinc-500">
                {(e.tamanoBytes / 1024).toFixed(0)} KB
                {canEvid ? (
                  <ConfirmSubmit
                    action={eliminarEvidenciaAction}
                    hidden={{ id: e.id, planId }}
                    label="Eliminar"
                    variant="danger"
                    confirm={{ question: "¿Eliminar evidencia?", confirmLabel: "Sí" }}
                  />
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      )}
      {canEvid ? <EvidenciaUploader planId={planId} tareaId={tareaId} /> : null}
    </div>
  );
}
