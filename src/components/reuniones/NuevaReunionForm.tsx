"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { crearReunionAction } from "@/modules/reuniones/actions/reunion-actions";

export function NuevaReunionForm({
  colegioId,
  modalidades,
  usuarios,
}: {
  colegioId: string;
  modalidades: { id: string; nombre: string }[];
  usuarios: { id: string; name: string }[];
}) {
  const [state, action] = useActionState(crearReunionAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  return (
    <details className="rounded-md border border-dashed border-zinc-300 p-3 dark:border-zinc-700">
      <summary className="cursor-pointer text-sm font-medium">Nueva reunión</summary>
      <form action={action} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input type="hidden" name="colegioId" value={colegioId} />
        <label className="text-xs sm:col-span-2">Asunto<input name="asunto" className={`${fieldControlClass} block w-full`} /></label>
        <label className="text-xs">Modalidad
          <select name="modalidadId" defaultValue="" className={`${fieldControlClass} block w-full`}>
            <option value="" disabled>Selecciona…</option>
            {modalidades.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
          </select>
        </label>
        <label className="text-xs">Responsable
          <select name="responsableUserId" defaultValue="" className={`${fieldControlClass} block w-full`}>
            <option value="">Sin responsable</option>
            {usuarios.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </label>
        <label className="text-xs">Fecha y hora<input name="fecha" type="datetime-local" className={`${fieldControlClass} block w-full`} /></label>
        <label className="text-xs">Próxima fecha<input name="proximaFecha" type="datetime-local" className={`${fieldControlClass} block w-full`} /></label>
        <label className="text-xs sm:col-span-2">Ubicación o enlace<input name="ubicacionEnlace" className={`${fieldControlClass} block w-full`} /></label>
        <label className="text-xs sm:col-span-2">Descripción<textarea name="descripcion" rows={2} className={`${fieldControlClass} block w-full`} /></label>
        <div className="sm:col-span-2"><SubmitButton pendingText="Creando…">Crear reunión</SubmitButton></div>
        {err ? <div className="sm:col-span-2"><Alert variant="error">{err}</Alert></div> : null}
      </form>
    </details>
  );
}
