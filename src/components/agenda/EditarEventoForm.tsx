"use client";

import { useActionState, useEffect, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { ColegioInducciones, Horario } from "@/components/agenda/form-parts";
import { actividadDetalleAction, actualizarEventoCalendarioAction, eventoReunionEditableAction } from "@/modules/agenda/actions/calendario-actions";
import { actualizarActividadAction } from "@/modules/actividades/actions/actividad-actions";
import { isoToLocalLima } from "@/modules/agenda/vista";
import type { CalendarEvent } from "@/modules/agenda/services/calendario-service";
import type { ActividadDetalle } from "@/modules/actividades/types";
import type { EventoReunionEditable } from "@/modules/reuniones/services/reunion-service";

function toISO(v: Date | string): string {
  return v instanceof Date ? v.toISOString() : new Date(v).toISOString();
}

/** Carga la edición de un evento (pendiente o reunión) y muestra el formulario corto. */
export function EditarEventoForm({ ev, colegios, onDone }: { ev: CalendarEvent; colegios: { id: string; nombre: string }[]; onDone: () => void }) {
  const [pendiente, setPendiente] = useState<ActividadDetalle | null>(null);
  const [reunion, setReunion] = useState<EventoReunionEditable | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    void (async () => {
      if (ev.kind === "pendiente") {
        const r = await actividadDetalleAction(ev.refId);
        if (!vivo) return;
        if (r.ok) setPendiente(r.data); else setError(r.error.message);
      } else {
        const r = await eventoReunionEditableAction(ev.refId);
        if (!vivo) return;
        if (r.ok) setReunion(r.data); else setError(r.error.message);
      }
    })();
    return () => { vivo = false; };
  }, [ev.kind, ev.refId]);

  if (error) return <Alert variant="error">{error}</Alert>;
  if (ev.kind === "pendiente") return pendiente ? <PendienteEdit d={pendiente} colegios={colegios} onDone={onDone} /> : <p className="text-xs text-muted">Cargando…</p>;
  return reunion ? <ReunionEdit d={reunion} colegios={colegios} onDone={onDone} /> : <p className="text-xs text-muted">Cargando…</p>;
}

function PendienteEdit({ d, colegios, onDone }: { d: ActividadDetalle; colegios: { id: string; nombre: string }[]; onDone: () => void }) {
  const [state, action] = useActionState(actualizarActividadAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  useEffect(() => { if (state?.ok) onDone(); }, [state, onDone]);
  return (
    <form action={action} className="flex flex-col gap-3 rounded-md border border-app-border p-3 text-sm">
      <input type="hidden" name="id" value={d.id} />
      {/* Valores ocultos automáticos. */}
      <input type="hidden" name="prioridad" value="MEDIA" />
      <input type="hidden" name="recordatorioMinutos" value="60" />
      <label className="flex flex-col gap-1">Título<input name="titulo" defaultValue={d.titulo} required maxLength={200} className={fieldControlClass} /></label>
      <Horario inicio={isoToLocalLima(toISO(d.fechaProgramada))} fin={d.fin ? isoToLocalLima(toISO(d.fin)) : ""} nombreInicio="fechaProgramada" />
      <ColegioInducciones colegios={colegios} requerido={false} defaultColegioId={d.colegioId ?? ""} defaultInduccionIds={d.inducciones.map((i) => i.planInduccionId)} />
      <label className="flex flex-col gap-1">Descripción<textarea name="descripcion" defaultValue={d.descripcion ?? ""} rows={2} className={fieldControlClass} /></label>
      {err ? <Alert variant="error">{err}</Alert> : null}
      <SubmitButton pendingText="Guardando…">Guardar pendiente</SubmitButton>
    </form>
  );
}

function ReunionEdit({ d, colegios, onDone }: { d: EventoReunionEditable; colegios: { id: string; nombre: string }[]; onDone: () => void }) {
  const [state, action] = useActionState(actualizarEventoCalendarioAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  useEffect(() => { if (state?.ok) onDone(); }, [state, onDone]);
  return (
    <form action={action} className="flex flex-col gap-3 rounded-md border border-app-border p-3 text-sm">
      <input type="hidden" name="id" value={d.id} />
      <label className="flex flex-col gap-1">Título<input name="titulo" defaultValue={d.titulo} required maxLength={200} className={fieldControlClass} /></label>
      <Horario inicio={isoToLocalLima(d.inicio)} fin={d.fin ? isoToLocalLima(d.fin) : ""} nombreInicio="fecha" />
      <ColegioInducciones colegios={colegios} requerido defaultColegioId={d.colegioId} defaultInduccionIds={d.planInduccionIds} />
      <label className="flex flex-col gap-1">Enlace de videollamada<input name="ubicacionEnlace" defaultValue={d.ubicacionEnlace ?? ""} maxLength={500} className={fieldControlClass} /></label>
      <label className="flex flex-col gap-1">Descripción<textarea name="descripcion" defaultValue={d.descripcion ?? ""} rows={2} className={fieldControlClass} /></label>
      {d.puedeGrupo ? (
        <label className="flex flex-col gap-1">Aplicar a
          <select name="alcance" defaultValue="una" className={fieldControlClass}>
            <option value="una">Solo esta asignación</option>
            <option value="grupo">Todas las asignaciones del grupo ({d.grupoCount})</option>
          </select>
        </label>
      ) : <input type="hidden" name="alcance" value="una" />}
      {err ? <Alert variant="error">{err}</Alert> : null}
      <SubmitButton pendingText="Guardando…">Guardar reunión</SubmitButton>
    </form>
  );
}
