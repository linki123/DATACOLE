"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { actualizarReunionAction, cancelarReunionAction, realizarReunionAction } from "@/modules/reuniones/actions/reunion-actions";
import type { ReunionDetail } from "@/modules/reuniones/types";

function toLocalInput(d: Date | null): string {
  if (!d) return "";
  const date = new Date(d);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function ReunionGestion({
  reunion,
  modalidades,
  usuarios,
}: {
  reunion: ReunionDetail;
  modalidades: { id: string; nombre: string }[];
  usuarios: { id: string; name: string }[];
}) {
  const [editState, editAction] = useActionState(actualizarReunionAction, undefined);
  const [realState, realAction] = useActionState(realizarReunionAction, undefined);
  const editErr = editState && !editState.ok ? editState.error.message : undefined;
  const realErr = realState && !realState.ok ? realState.error.message : undefined;

  return (
    <div className="flex flex-col gap-6">
      <form action={editAction} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input type="hidden" name="id" value={reunion.id} />
        <label className="text-xs sm:col-span-2">Asunto<input name="asunto" defaultValue={reunion.asunto} className={`${fieldControlClass} block w-full`} /></label>
        <label className="text-xs">Modalidad
          <select name="modalidadId" defaultValue={reunion.modalidadId ?? ""} className={`${fieldControlClass} block w-full`}>
            <option value="" disabled>Selecciona…</option>
            {modalidades.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
          </select>
        </label>
        <label className="text-xs">Responsable
          <select name="responsableUserId" defaultValue={reunion.responsableUserId ?? ""} className={`${fieldControlClass} block w-full`}>
            <option value="">Sin responsable</option>
            {usuarios.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </label>
        <label className="text-xs">Fecha y hora<input name="fecha" type="datetime-local" defaultValue={toLocalInput(reunion.fecha)} className={`${fieldControlClass} block w-full`} /></label>
        <label className="text-xs">Próxima fecha<input name="proximaFecha" type="datetime-local" defaultValue={toLocalInput(reunion.proximaFecha)} className={`${fieldControlClass} block w-full`} /></label>
        <label className="text-xs sm:col-span-2">Ubicación o enlace<input name="ubicacionEnlace" defaultValue={reunion.ubicacionEnlace ?? ""} className={`${fieldControlClass} block w-full`} /></label>
        <label className="text-xs sm:col-span-2">Descripción<textarea name="descripcion" defaultValue={reunion.descripcion ?? ""} rows={2} className={`${fieldControlClass} block w-full`} /></label>
        <div className="sm:col-span-2"><SubmitButton pendingText="Guardando…">Guardar reunión</SubmitButton></div>
        {editErr ? <div className="sm:col-span-2"><Alert variant="error">{editErr}</Alert></div> : null}
      </form>

      <div className="flex flex-col gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <h3 className="text-sm font-semibold">Cerrar la reunión</h3>
        <form action={realAction} className="flex flex-col gap-2">
          <input type="hidden" name="id" value={reunion.id} />
          <label className="text-xs">Resultado (obligatorio)<textarea name="resultado" rows={3} className={`${fieldControlClass} block w-full`} /></label>
          <label className="text-xs">Próxima fecha<input name="proximaFecha" type="datetime-local" className={`${fieldControlClass} block w-64`} /></label>
          <div className="flex items-center gap-3">
            <SubmitButton variant="default" pendingText="Guardando…">Marcar como realizada</SubmitButton>
            <ConfirmSubmit action={cancelarReunionAction} hidden={{ id: reunion.id }} label="Cancelar reunión" variant="danger" confirm={{ question: "¿Cancelar la reunión?", confirmLabel: "Sí, cancelar" }} />
          </div>
          {realErr ? <Alert variant="error">{realErr}</Alert> : null}
        </form>
      </div>
    </div>
  );
}
