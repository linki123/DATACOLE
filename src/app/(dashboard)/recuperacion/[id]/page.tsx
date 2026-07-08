import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Activity, BarChart3, Circle, CircleCheck, CircleDot, ClipboardList, TriangleAlert, User } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProgressStatus } from "@/components/ui/ProgressStatus";
import { SectionCard } from "@/components/ui/SectionCard";
import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { StatCard } from "@/components/ui/StatCard";
import { NivelBadge } from "@/components/diagnosticos/NivelBadge";
import { AgregarInduccionForm } from "@/components/recuperacion/AgregarInduccionForm";
import { CriterioChecklistRow } from "@/components/recuperacion/CriterioChecklistRow";
import { EstadoPlanBadge } from "@/components/recuperacion/PlanBadges";
import { InduccionEstadoBadge } from "@/components/recuperacion/InduccionEstadoBadge";
import { InduccionStepper } from "@/components/recuperacion/InduccionStepper";
import { PlanEditForm } from "@/components/recuperacion/PlanEditForm";
import { EvidenciaInduccionForm } from "@/components/recuperacion/EvidenciaInduccionForm";
import { TareaForm } from "@/components/recuperacion/TareaForm";
import { NotFoundError } from "@/lib/errors";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import {
  actualizarTareaAction,
  cambiarEstadoAction,
  crearTareaAction,
  quitarInduccionAction,
  quitarTareaAction,
} from "@/modules/recuperacion/actions/plan-actions";
import { puedeTransicionar, type EstadoPlan } from "@/modules/recuperacion/estados";
import { getCatalogosParaPlan, getPlanDetalle } from "@/modules/recuperacion/services/plan-service";
import { getFlujoPorInducciones } from "@/modules/recuperacion/repositories/flujo-induccion-repository";
import { getDiagnosticoVigente } from "@/modules/diagnosticos/services/evolucion-config-service";
import { ReevaluarButton } from "@/components/diagnosticos/ReevaluarButton";
import { pasosFlujo, SIGUIENTE_ACCION_LABEL, type FlujoResultado } from "@/modules/recuperacion/flujo-induccion";
import { seleccionarInduccion } from "@/modules/recuperacion/navegacion";
import type { InduccionInstanciaItem, PlanDetail } from "@/modules/recuperacion/types";

export const metadata: Metadata = { title: "Ruta de Inducciones | Sistema de Gestión de Colegios" };

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v ?? "").trim();
}

export default async function PlanPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "recuperacion.ver")) return <AccessDenied />;

  const { id } = await params;
  const sp = await searchParams;
  let detalle: Awaited<ReturnType<typeof getPlanDetalle>>;
  try {
    detalle = await getPlanDetalle(id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  const { plan, inducciones, resumen } = detalle;

  const canEdit = hasPermission(user, "recuperacion.editar");
  const canEstructura = hasPermission(user, "recuperacion.estructura");
  const canCerrar = hasPermission(user, "recuperacion.cerrar");
  const { inducciones: catalogo } = await getCatalogosParaPlan();
  // Diagnóstico vigente (evoluciona automáticamente con las inducciones; no toca el histórico).
  const vigente = hasPermission(user, "diagnosticos.ver") ? await getDiagnosticoVigente(plan.colegioId).catch(() => null) : null;

  // Inducción seleccionada (stepper) → su ficha individual. El query `induccion` debe
  // pertenecer a ESTE plan; si no, se ignora y se abre la primera (nunca 404).
  const selId = one(sp.induccion);
  const seleccionada = seleccionarInduccion(inducciones, selId);
  const induccionFull = seleccionada ? (plan.inducciones.find((i) => i.id === seleccionada.id) ?? null) : null;
  // Flujo Reunión→Reporte→Completada de la inducción seleccionada (siguiente acción).
  const flujo = seleccionada ? (await getFlujoPorInducciones([seleccionada.id], new Date())).get(seleccionada.id) ?? null : null;

  const candidatas: { estado: EstadoPlan; label: string; allowed: boolean }[] = [
    { estado: "EN_PROGRESO", label: "Marcar en progreso", allowed: canEdit },
    { estado: "CERRADO", label: "Cerrar plan", allowed: canCerrar },
    { estado: "CANCELADO", label: "Cancelar plan", allowed: canCerrar },
  ];
  const transiciones = candidatas.filter((t) => t.allowed && puedeTransicionar(plan.estado, t.estado));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={ClipboardList}
        title={`Ruta de Inducciones · ${plan.colegioNombre}`}
        breadcrumbs={[
          { label: "Ruta de Inducciones", href: "/recuperacion" },
          { label: plan.colegioNombre, href: `/colegios/${plan.colegioId}` },
          { label: "Ruta" },
        ]}
        actions={
          <span className="flex items-center gap-2 text-sm">
            <EstadoPlanBadge estado={plan.estado} />
            {plan.diagnosticoNivelCode ? <NivelBadge code={plan.diagnosticoNivelCode} nombre={plan.diagnosticoNivelNombre} /> : <span className="text-xs text-zinc-500">Sin diagnóstico</span>}
            {plan.diagnosticoId ? <Link href={`/diagnosticos/${plan.diagnosticoId}`} className="text-zinc-600 underline dark:text-zinc-400">ver diagnóstico</Link> : null}
          </span>
        }
      />

      {/* Resumen general del plan (avance = criterios completados / total). */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800 sm:col-span-2">
          <p className="text-xs uppercase tracking-wide text-zinc-500">Avance general</p>
          <div className="mt-2"><ProgressStatus progreso={resumen.avanceGeneral} /></div>
        </div>
        <StatCard label="Completadas" value={`${resumen.completadas}/${inducciones.length}`} icon={CircleCheck} tono="verde" />
        <StatCard label="En proceso" value={resumen.enProceso} icon={CircleDot} tono="ambar" />
        <StatCard label="Pendientes" value={resumen.pendientes} icon={Circle} tono="gris" />
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Responsable" value={<span className="text-base">{plan.responsableNombre ?? "—"}</span>} icon={User} tono="azul" />
        <StatCard label="Inducciones" value={inducciones.length} icon={Activity} tono="azul" />
        <StatCard label="Fecha objetivo" value={<span className="text-base">{plan.fechaObjetivo ? plan.fechaObjetivo.toLocaleDateString("es") : "—"}</span>} icon={BarChart3} tono="gris" />
      </section>

      {vigente ? (
        <SectionCard
          title="Diagnóstico vigente (evolución automática)"
          icon={BarChart3}
          description={`${vigente.nivelNombre ?? "—"} · ${vigente.porcentaje !== null ? `${Number(vigente.porcentaje)}%` : "—"} — evoluciona con las inducciones; el diagnóstico original permanece como histórico.`}
          actions={canEdit ? <ReevaluarButton colegioId={plan.colegioId} /> : null}
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="border-b border-app-border text-left text-xs text-muted"><th className="p-2">Criterio</th><th className="p-2">Inicial</th><th className="p-2">Vigente</th><th className="p-2">Origen</th><th className="p-2">Estado</th></tr></thead>
              <tbody>
                {vigente.detalles.map((d) => (
                  <tr key={d.id} className="border-b border-app-border/60">
                    <td className="p-2"><span className="font-medium">{d.criterioNombre}</span> <span className="text-xs text-muted">· {d.moduloNombre}</span></td>
                    <td className="p-2">{d.notaInicialCode}</td>
                    <td className="p-2 font-medium">{d.notaVigenteCode}{d.notaVigenteCode !== d.notaInicialCode ? <span className="ml-1 text-xs text-emerald-600">▲</span> : null}</td>
                    <td className="p-2 text-xs text-muted">{d.origen.toLowerCase()}</td>
                    <td className="p-2">{d.estado === "REVISION_REQUERIDA" ? <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">Revisión requerida</span> : <span className="text-xs text-muted">Vigente</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      ) : null}

      {transiciones.length > 0 ? (
        <section className="flex flex-wrap items-center gap-3">
          {transiciones.map((t) => (
            <ConfirmSubmit key={t.estado} action={cambiarEstadoAction} hidden={{ id: plan.id, estado: t.estado }} label={t.label} variant={t.estado === "CANCELADO" ? "danger" : "default"} confirm={{ question: `¿${t.label}?`, confirmLabel: "Confirmar" }} />
          ))}
        </section>
      ) : null}

      {/* El responsable es SIEMPRE el asesor con asignación activa del colegio (no editable aquí). */}
      {!plan.responsableNombre ? (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-300">
          Sin asesor asignado. Jefatura debe asignar un asesor al colegio desde el módulo de asignaciones; el responsable del plan se toma de ahí.
        </p>
      ) : null}

      {canEdit ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Datos del plan</h2>
          <PlanEditForm plan={plan} />
        </section>
      ) : null}

      {inducciones.length === 0 ? (
        <p className="rounded-md border border-zinc-200 p-6 text-center text-sm text-zinc-500 dark:border-zinc-800">Este plan no tiene inducciones.</p>
      ) : (
        <>
          {/* Stepper: una tarjeta seleccionable por inducción (sin reset de scroll) */}
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-medium">Inducciones</h2>
              {canEstructura ? <AgregarInduccionForm planId={plan.id} inducciones={catalogo} /> : null}
            </div>
            <InduccionStepper
              planId={plan.id}
              selectedId={seleccionada?.id ?? null}
              inducciones={inducciones.map((i) => ({ id: i.id, nombre: i.nombre, estado: i.estado, progreso: i.progreso }))}
            />
          </section>

          {/* Ficha de la inducción seleccionada */}
          {seleccionada && induccionFull ? (
            <section id="ficha-induccion" tabIndex={-1} className="scroll-mt-4 outline-none">
              <SectionCard
                title={seleccionada.nombre}
                icon={Activity}
                description={`${seleccionada.tareasCompletadas} de ${seleccionada.tareasTotal} criterios completados`}
                actions={<InduccionEstadoBadge estado={seleccionada.estado} progreso={seleccionada.progreso} pill />}
              >
                {flujo ? <FlujoInduccion flujo={flujo} /> : null}

                <InduccionCriterios ind={induccionFull} plan={plan} canEdit={canEdit} canEstructura={canEstructura} />
              </SectionCard>

              {/* Único bloque secundario: constancia/evidencia del trabajo de la inducción. */}
              <div className="mt-4">
                <CollapsibleSection title="Evidencia de la inducción">
                  {canEdit ? (
                    <EvidenciaInduccionForm key={seleccionada.id} planId={plan.id} planInduccionId={seleccionada.id} />
                  ) : (
                    <p className="text-sm text-muted">No tienes permiso para registrar evidencia.</p>
                  )}
                </CollapsibleSection>
              </div>
            </section>
          ) : null}
        </>
      )}

      {/* Evidencias generales antiguas: SOLO LECTURA. Las nuevas evidencias se registran
          dentro del reporte/tarea de la inducción correspondiente (no hay carga general). */}
      {plan.evidenciasPlan.length > 0 ? (
        <SectionCard title="Evidencias históricas del plan (solo lectura)">
          <ul className="flex flex-col gap-1">
            {plan.evidenciasPlan.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <a href={`/api/evidencias/${e.id}`} className="underline" target="_blank" rel="noopener noreferrer">{e.nombre}</a>
                <span className="text-xs text-zinc-500">{(e.tamanoBytes / 1024).toFixed(0)} KB · histórico</span>
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}
    </div>
  );
}

/** Stepper Reunión → Reporte → Completada + única siguiente acción. */
function FlujoInduccion({ flujo }: { flujo: FlujoResultado }) {
  const pasos = pasosFlujo(flujo.etapa);
  const etapas: { key: keyof typeof pasos; label: string }[] = [
    { key: "reunion", label: "Reunión" },
    { key: "reporte", label: "Reporte" },
    { key: "completada", label: "Completada" },
  ];
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-app-border bg-surface-muted/40 p-3">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {etapas.map((e, i) => {
          const hecho = pasos[e.key];
          return (
            <li key={e.key} className="flex items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 text-sm ${hecho ? "font-medium text-emerald-700 dark:text-emerald-400" : "text-muted"}`}>
                {hecho ? <CircleCheck className="size-4" aria-hidden /> : <Circle className="size-4" aria-hidden />}
                {e.label}
              </span>
              {i < etapas.length - 1 ? <span className="text-muted" aria-hidden>→</span> : null}
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs uppercase tracking-wide text-muted">Siguiente acción:</span>
        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${flujo.vencida ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300" : "border-primary-200 bg-primary-50 text-primary-700 dark:border-primary-900/50 dark:bg-primary-900/30 dark:text-primary-200"}`}>
          {flujo.vencida ? <TriangleAlert className="size-3.5" aria-hidden /> : null}
          {SIGUIENTE_ACCION_LABEL[flujo.siguiente]}
        </span>
        <span className="text-xs text-muted">— usa los formularios de seguimiento o tareas más abajo.</span>
      </div>
    </div>
  );
}

type CriteriosProps = {
  ind: InduccionInstanciaItem;
  plan: PlanDetail;
  canEdit: boolean;
  canEstructura: boolean;
};

/**
 * CRITERIOS (checklist) de la inducción seleccionada. Cada criterio se marca/comenta; el
 * progreso de la inducción se deriva de los criterios completados. La edición estructural
 * (título/peso) y el alta/baja de criterios quedan reservadas a jefatura.
 */
function InduccionCriterios({ ind, plan, canEdit, canEstructura }: CriteriosProps) {
  const completados = ind.tareas.filter((t) => t.completado).length;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="w-full max-w-md"><ProgressStatus progreso={ind.progreso} /></div>
        {canEstructura ? (
          <ConfirmSubmit action={quitarInduccionAction} hidden={{ planInduccionId: ind.id, planId: plan.id }} label="Quitar inducción" variant="danger" confirm={{ question: "¿Quitar esta inducción y sus criterios?", confirmLabel: "Sí, quitar" }} />
        ) : null}
      </div>

      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium">Criterios</h4>
        <span className="text-xs text-muted">{completados} de {ind.tareas.length} completados</span>
      </div>

      {ind.tareas.length === 0 ? (
        <p className="text-sm text-zinc-500">Esta inducción no tiene criterios.</p>
      ) : (
        <ul className="divide-y divide-app-border rounded-md border border-app-border px-3">
          {ind.tareas.map((t) => (
            <li key={t.id}>
              <CriterioChecklistRow planId={plan.id} criterio={t} canEdit={canEdit} />
              {canEstructura ? (
                <details className="pb-2.5">
                  <summary className="cursor-pointer text-xs text-muted hover:underline">Editar criterio (estructura)</summary>
                  <div className="mt-2 flex flex-col gap-2">
                    <TareaForm action={actualizarTareaAction} planId={plan.id} tarea={t} submitLabel="Guardar criterio" />
                    <ConfirmSubmit action={quitarTareaAction} hidden={{ tareaId: t.id, planId: plan.id }} label="Eliminar criterio" variant="danger" confirm={{ question: "¿Eliminar este criterio?", confirmLabel: "Sí, eliminar" }} />
                  </div>
                </details>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {canEstructura ? (
        <details className="rounded-md border border-dashed border-zinc-300 p-3 dark:border-zinc-700">
          <summary className="cursor-pointer text-sm font-medium">Agregar criterio</summary>
          <div className="mt-3">
            <TareaForm action={crearTareaAction} planId={plan.id} planInduccionId={ind.id} submitLabel="Crear criterio" />
          </div>
        </details>
      ) : null}
    </div>
  );
}
