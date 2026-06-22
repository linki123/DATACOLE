"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { crearTicketAction } from "@/modules/tickets/actions/ticket-actions";

export function NuevoTicketForm({
  colegios,
  categorias,
  prioridades,
  colegioIdDefault,
}: {
  colegios: { id: string; nombre: string }[];
  categorias: { id: string; nombre: string }[];
  prioridades: { id: string; nombre: string }[];
  colegioIdDefault?: string;
}) {
  const [state, action] = useActionState(crearTicketAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  const fieldErr = state && !state.ok ? state.error.fieldErrors : undefined;

  return (
    <form action={action} className="flex max-w-2xl flex-col gap-3">
      <label className="text-xs">Colegio
        <select name="colegioId" defaultValue={colegioIdDefault ?? ""} className={`${fieldControlClass} block w-full`}>
          <option value="" disabled>Selecciona…</option>
          {colegios.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </label>
      <label className="text-xs">Asunto<input name="asunto" className={`${fieldControlClass} block w-full`} /></label>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="text-xs">Categoría
          <select name="categoriaId" defaultValue="" className={`${fieldControlClass} block w-full`}>
            <option value="" disabled>Selecciona…</option>
            {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </label>
        <label className="text-xs">Prioridad
          <select name="prioridadId" defaultValue="" className={`${fieldControlClass} block w-full`}>
            <option value="" disabled>Selecciona…</option>
            {prioridades.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </label>
      </div>
      <label className="text-xs">Descripción<textarea name="descripcion" rows={3} className={`${fieldControlClass} block w-full`} /></label>
      <div><SubmitButton pendingText="Creando…">Crear ticket</SubmitButton></div>
      {err ? <Alert variant="error">{err}{fieldErr ? ` (${Object.values(fieldErr).flat().join(", ")})` : ""}</Alert> : null}
    </form>
  );
}
