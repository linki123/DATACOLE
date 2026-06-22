import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Activity, BarChart3, Circle, CircleCheck, CircleDot, ClipboardList, TriangleAlert, User } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProgressStatus } from "@/components/ui/ProgressStatus";
import { SectionCard } from "@/components/ui/SectionCard";
import { StatCard } from "@/components/ui/StatCard";
import { NivelBadge } from "@/components/diagnosticos/NivelBadge";
import { AgregarInduccionForm } from "@/components/recuperacion/AgregarInduccionForm";
import { AvanceForm } from "@/components/recuperacion/AvanceForm";
import { EstadoPlanBadge } from "@/components/recuperacion/PlanBadges";
import { EvidenciaUploader } from "@/components/recuperacion/EvidenciaUploader";
import { InduccionEstadoBadge } from "@/components/recuperacion/InduccionEstadoBadge";
import { InduccionStepper } from "@/components/recuperacion/InduccionStepper";
import { PlanEditForm } from "@/components/recuperacion/PlanEditForm";
import { ReporteInduccionForm } from "@/components/recuperacion/ReporteInduccionForm";
import { ReporteInduccionHistorial } from "@/components/recuperacion/ReporteInduccionHistorial";
import { TareaForm } from "@/components/recuperacion/TareaForm";
import { TareaOperativaForm } from "@/components/recuperacion/TareaOperativaForm";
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
import { getCatalogosParaPlan, getPlanDetalle, getResponsablesDisponibles } from "@/modules/recuperacion/services/plan-service";
import { getHistorialReportes } from "@/modules/recuperacion/services/reporte-induccion-service";
import type { EvidenciaItem, InduccionInstanciaItem, PlanDetail } from "@/modules/recuperacion/types";

export const metadata: Metadata = { title: "Plan de recuperación | Sistema de Gestión de Colegios" };

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v ?? "").trim();
}
function tareaVencida(t: PlanDetail["inducciones"][number]["tareas"][number]): boolean {
  return t.avance < 100 && t.proximaFecha !== null && t.proximaFecha.getTime() < Date.now();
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
  const canEvid = hasPermission(user, "evidencias.gestionar");
  const [{ estados, inducciones: catalogo }, usuarios] = await Promise.all([getCatalogosParaPlan(), getResponsablesDisponibles()]);

  // Inducción seleccionada (stepper) → su ficha individual.
  const selId = one(sp.induccion);
  const seleccionada = inducciones.find((i) => i.id === selId) ?? inducciones[0] ?? null;
  const induccionFull = seleccionada ? (plan.inducciones.find((i) => i.id === seleccionada.id) ?? null) : null;
  const historial = seleccionada ? await getHistorialReportes(seleccionada.id) : [];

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
        title={`Plan de recuperación · ${plan.colegioNombre}`}
        breadcrumbs={[
          { label: "Recuperación", href: "/recuperacion" },
          { label: plan.colegioNombre, href: `/colegios/${plan.colegioId}` },
          { label: "Plan" },
        ]}
        actions={
          <span className="flex items-center gap-2 text-sm">
            <EstadoPlanBadge estado={plan.estado} />
            {plan.diagnosticoNivelCode ? <NivelBadge code={plan.diagnosticoNivelCode} nombre={plan.diagnosticoNivelNombre} /> : <span className="text-xs text-zinc-500">Sin diagnóstico</span>}
            {plan.diagnosticoId ? <Link href={`/diagnosticos/${plan.diagnosticoId}`} className="text-zinc-600 underline dark:text-zinc-400">ver diagnóstico</Link> : null}
          </span>
        }
      />

      {/* Resumen general del plan */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800 sm:col-span-2">
          <p className="text-xs uppercase tracking-wide text-zinc-500">Avance general</p>
          <div className="mt-2"><ProgressStatus progreso={resumen.avanceGeneral} vencida={resumen.vencidas > 0 && resumen.avanceGeneral < 100} /></div>
        </div>
        <StatCard label="Completadas" value={`${resumen.completadas}/${inducciones.length}`} icon={CircleCheck} tono="verde" />
        <StatCard label="En proceso" value={resumen.enProceso} icon={CircleDot} tono="ambar" />
        <StatCard label="Pendientes" value={resumen.pendientes} icon={Circle} tono="gris" />
        <StatCard label="Vencidas" value={resumen.vencidas} icon={TriangleAlert} tono={resumen.vencidas > 0 ? "rojo" : "verde"} />
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Responsable" value={<span className="text-base">{plan.responsableNombre ?? "—"}</span>} icon={User} tono="azul" />
        <StatCard label="Inducciones" value={inducciones.length} icon={Activity} tono="azul" />
        <StatCard label="Fecha objetivo" value={<span className="text-base">{plan.fechaObjetivo ? plan.fechaObjetivo.toLocaleDateString("es") : "—"}</span>} icon={BarChart3} tono="gris" />
      </section>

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
                description={`${seleccionada.tareasCompletadas}/${seleccionada.tareasTotal} tareas`}
                actions={<InduccionEstadoBadge estado={seleccionada.estado} progreso={seleccionada.progreso} pill />}
              >
                <InduccionTareas ind={induccionFull} plan={plan} canEdit={canEdit} canEstructura={canEstructura} canEvid={canEvid} estados={estados} usuarios={usuarios} />

                <div className="flex flex-col gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
                  <h3 className="text-base font-semibold">Nuevo seguimiento</h3>
                  {canEdit ? (
                    <ReporteInduccionForm planId={plan.id} planInduccionId={seleccionada.id} responsableNombre={plan.responsableNombre} ultimo={historial[0] ?? null} />
                  ) : (
                    <p className="text-sm text-zinc-500">No tienes permiso para registrar seguimiento.</p>
                  )}
                </div>

                <div className="flex flex-col gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
                  <h3 className="text-base font-semibold">Reporte actual e historial</h3>
                  <ReporteInduccionHistorial reportes={historial} />
                </div>
              </SectionCard>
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

type TareasProps = {
  ind: InduccionInstanciaItem;
  plan: PlanDetail;
  canEdit: boolean;
  canEstructura: boolean;
  canEvid: boolean;
  estados: { id: string; nombre: string }[];
  usuarios: { id: string; name: string }[];
};

/** Tareas de la inducción seleccionada (avance, edición operativa/estructural, evidencias). */
function InduccionTareas({ ind, plan, canEdit, canEstructura, canEvid, estados, usuarios }: TareasProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="w-full max-w-md"><ProgressStatus progreso={ind.progreso} vencida={ind.tareas.some(tareaVencida) && ind.progreso < 100} /></div>
        {canEstructura ? (
          <ConfirmSubmit action={quitarInduccionAction} hidden={{ planInduccionId: ind.id, planId: plan.id }} label="Quitar inducción" variant="danger" confirm={{ question: "¿Quitar esta inducción y sus tareas?", confirmLabel: "Sí, quitar" }} />
        ) : null}
      </div>

      <h4 className="text-sm font-medium">Tareas</h4>
      {ind.tareas.length === 0 ? <p className="text-sm text-zinc-500">Sin tareas.</p> : null}
      {ind.tareas.map((t) => (
        <details key={t.id} className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
          <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium">{t.titulo}</span>
            <span className="flex items-center gap-2">
              <ProgressStatus variant="compact" progreso={t.avance} vencida={tareaVencida(t)} />
              {t.responsableNombre ? <span className="text-xs text-zinc-500">· {t.responsableNombre}</span> : null}
            </span>
          </summary>
          <div className="mt-3 flex flex-col gap-3">
            {canEdit ? <AvanceForm planId={plan.id} tareaId={t.id} avance={t.avance} /> : null}
            {canEstructura ? (
              <TareaForm action={actualizarTareaAction} planId={plan.id} tarea={t} estados={estados} usuarios={usuarios} submitLabel="Guardar tarea" />
            ) : canEdit ? (
              <TareaOperativaForm planId={plan.id} tarea={t} estados={estados} usuarios={usuarios} />
            ) : (
              <TareaReadOnly tarea={t} />
            )}
            <Evidencias evidencias={t.evidencias} planId={plan.id} tareaId={t.id} canEvid={canEvid} />
            {canEstructura ? (
              <ConfirmSubmit action={quitarTareaAction} hidden={{ tareaId: t.id, planId: plan.id }} label="Eliminar tarea" variant="danger" confirm={{ question: "¿Eliminar esta tarea?", confirmLabel: "Sí, eliminar" }} />
            ) : null}
          </div>
        </details>
      ))}

      {canEstructura ? (
        <details className="rounded-md border border-dashed border-zinc-300 p-3 dark:border-zinc-700">
          <summary className="cursor-pointer text-sm font-medium">Agregar tarea</summary>
          <div className="mt-3">
            <TareaForm action={crearTareaAction} planId={plan.id} planInduccionId={ind.id} estados={estados} usuarios={usuarios} submitLabel="Crear tarea" />
          </div>
        </details>
      ) : null}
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

function Evidencias({ evidencias, planId, tareaId, canEvid }: { evidencias: EvidenciaItem[]; planId: string; tareaId?: string; canEvid: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      {evidencias.length === 0 ? (
        <p className="text-xs text-zinc-500">Sin evidencias.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {evidencias.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <a href={`/api/evidencias/${e.id}`} className="underline" target="_blank" rel="noopener noreferrer">{e.nombre}</a>
              <span className="flex items-center gap-2 text-xs text-zinc-500">
                {(e.tamanoBytes / 1024).toFixed(0)} KB
                {canEvid ? (
                  <ConfirmSubmit action={eliminarEvidenciaAction} hidden={{ id: e.id, planId }} label="Eliminar" variant="danger" confirm={{ question: "¿Eliminar evidencia?", confirmLabel: "Sí" }} />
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
