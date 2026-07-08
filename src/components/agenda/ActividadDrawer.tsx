"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { ColegioInducciones, Horario } from "@/components/agenda/form-parts";
import { crearActividadAction } from "@/modules/actividades/actions/actividad-actions";
import { crearEventoCalendarioAction } from "@/modules/agenda/actions/calendario-actions";

export type DatosFormActividad = {
  colegios: { id: string; nombre: string }[];
  asesores: { userId: string; nombre: string }[];
  puedeAsignarOtros: boolean;
  puedePendientes: boolean;
  puedeReuniones: boolean;
};

type Props = {
  abierto: boolean;
  onClose: () => void;
  inicioPrefill: string; // datetime-local (hora de Lima)
  finPrefill: string;
  datosForm: DatosFormActividad;
  /** Mensaje de éxito (p. ej. contador actualizado) para mostrarlo fuera del drawer. */
  onCreado?: (mensaje: string) => void;
};

type Tipo = "reunion" | "pendiente";

export function ActividadDrawer({ abierto, onClose, inicioPrefill, finPrefill, datosForm, onCreado }: Props) {
  const router = useRouter();
  // Primer tipo disponible según permisos.
  const tipos = useMemo(() => {
    const t: Tipo[] = [];
    if (datosForm.puedeReuniones) t.push("reunion");
    if (datosForm.puedePendientes) t.push("pendiente");
    return t;
  }, [datosForm.puedeReuniones, datosForm.puedePendientes]);
  const [tipo, setTipo] = useState<Tipo>(tipos[0] ?? "pendiente");

  if (!abierto) return null;
  // Cierra solo cuando la acción terminó correctamente; propaga el mensaje de éxito.
  const onDone = (mensaje?: string) => { if (mensaje) onCreado?.(mensaje); onClose(); router.refresh(); };

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/30" onClick={onClose} aria-hidden />
      <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col gap-4 overflow-y-auto border-l border-app-border bg-surface p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Nueva actividad</h2>
          <button type="button" onClick={onClose} className="rounded-md p-1 text-muted hover:bg-surface-muted" aria-label="Cerrar"><X className="size-5" /></button>
        </div>

        <label className="flex flex-col gap-1 text-sm">
          Tipo
          <select value={tipo} onChange={(e) => setTipo(e.target.value as Tipo)} className={fieldControlClass}>
            {tipos.includes("reunion") ? <option value="reunion">Reunión</option> : null}
            {tipos.includes("pendiente") ? <option value="pendiente">Pendiente</option> : null}
          </select>
        </label>

        {tipo === "pendiente" ? (
          <PendienteForm datosForm={datosForm} inicio={inicioPrefill} fin={finPrefill} onDone={onDone} />
        ) : (
          <EventoForm datosForm={datosForm} inicio={inicioPrefill} fin={finPrefill} onDone={onDone} />
        )}
      </aside>
    </>
  );
}

/** Asignación múltiple (jefatura) para reuniones y pendientes. */
function AsignadosPicker({ asesores }: { asesores: { userId: string; nombre: string }[] }) {
  const [todos, setTodos] = useState(false);
  return (
    <fieldset className="flex flex-col gap-1 rounded-md border border-app-border p-2 text-sm">
      <legend className="px-1 text-xs text-muted">Asignar a</legend>
      <label className="flex items-center gap-2 text-xs font-medium"><input type="checkbox" name="asignarATodos" value="1" checked={todos} onChange={(e) => setTodos(e.target.checked)} /> Todos los asesores</label>
      {!todos ? (
        <div className="max-h-32 overflow-y-auto">
          {asesores.map((a) => <label key={a.userId} className="flex items-center gap-2 text-xs"><input type="checkbox" name="asignadosUserIds" value={a.userId} /> {a.nombre}</label>)}
        </div>
      ) : null}
      <p className="text-[11px] text-muted">Si no eliges a nadie, la actividad queda asignada a ti.</p>
    </fieldset>
  );
}

function EventoForm({ datosForm, inicio, fin, onDone }: { datosForm: DatosFormActividad; inicio: string; fin: string; onDone: (mensaje?: string) => void }) {
  const [state, action] = useActionState(crearEventoCalendarioAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  useEffect(() => { if (state?.ok) onDone(state.data?.message); }, [state, onDone]);
  return (
    <form action={action} className="flex flex-col gap-3 text-sm">
      <label className="flex flex-col gap-1">Título<input name="titulo" required maxLength={200} className={fieldControlClass} /></label>
      <Horario inicio={inicio} fin={fin} nombreInicio="fecha" />
      <ColegioInducciones colegios={datosForm.colegios} requerido />
      <label className="flex flex-col gap-1">Enlace de videollamada<input name="ubicacionEnlace" maxLength={500} placeholder="https://…" className={fieldControlClass} /></label>
      <label className="flex flex-col gap-1">Descripción (opcional)<textarea name="descripcion" rows={2} maxLength={2000} className={fieldControlClass} /></label>
      {datosForm.puedeAsignarOtros ? <AsignadosPicker asesores={datosForm.asesores} /> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}
      <SubmitButton pendingText="Guardando…">Agendar reunión</SubmitButton>
    </form>
  );
}

function PendienteForm({ datosForm, inicio, fin, onDone }: { datosForm: DatosFormActividad; inicio: string; fin: string; onDone: () => void }) {
  const [state, action] = useActionState(crearActividadAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  useEffect(() => { if (state?.ok) onDone(); }, [state, onDone]);
  return (
    <form action={action} className="flex flex-col gap-3 text-sm">
      {/* Valores automáticos (no ocupan espacio en el formulario). */}
      <input type="hidden" name="prioridad" value="MEDIA" />
      <input type="hidden" name="recordatorioMinutos" value="60" />
      <label className="flex flex-col gap-1">Título<input name="titulo" required maxLength={200} className={fieldControlClass} /></label>
      <Horario inicio={inicio} fin={fin} nombreInicio="fechaProgramada" />
      <ColegioInducciones colegios={datosForm.colegios} requerido={false} />
      <label className="flex flex-col gap-1">Descripción (opcional)<textarea name="descripcion" rows={2} maxLength={2000} className={fieldControlClass} /></label>
      {datosForm.puedeAsignarOtros ? <AsignadosPicker asesores={datosForm.asesores} /> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}
      <SubmitButton pendingText="Guardando…">Crear pendiente</SubmitButton>
    </form>
  );
}
