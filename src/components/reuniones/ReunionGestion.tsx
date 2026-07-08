"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { actualizarReunionAction, cancelarReunionAction, confirmarReunionAction, realizarReunionAction, reprogramarReunionAction } from "@/modules/reuniones/actions/reunion-actions";
import { ESTADO_REUNION_LABEL, puedeConfirmar, puedeReprogramar, puedeTransicionarReunion } from "@/modules/reuniones/estados-reunion";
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
  const [confState, confAction] = useActionState(confirmarReunionAction, undefined);
  const [reproState, reproAction] = useActionState(reprogramarReunionAction, undefined);
  const [cancState, cancAction] = useActionState(cancelarReunionAction, undefined);
  const editErr = editState && !editState.ok ? editState.error.message : undefined;
  const realErr = realState && !realState.ok ? realState.error.message : undefined;
  const flujoErr =
    (confState && !confState.ok ? confState.error.message : undefined) ??
    (reproState && !reproState.ok ? reproState.error.message : undefined) ??
    (cancState && !cancState.ok ? cancState.error.message : undefined);
  const puedeRealizar = puedeTransicionarReunion(reunion.estado, "REALIZADA");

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

      <div className="flex flex-col gap-3 border-t border-app-border pt-4">
        <h3 className="text-sm font-semibold">Estado: {ESTADO_REUNION_LABEL[reunion.estado]}</h3>

        {puedeConfirmar(reunion.estado) ? (
          <form action={confAction} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="id" value={reunion.id} />
            <label className="text-xs">Observación (opcional)<input name="observacion" className={`${fieldControlClass} block w-64`} /></label>
            <SubmitButton variant="default" pendingText="Confirmando…">Confirmar reunión</SubmitButton>
          </form>
        ) : null}

        {puedeReprogramar(reunion.estado) ? (
          <form action={reproAction} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="id" value={reunion.id} />
            <label className="text-xs">Nueva fecha<input name="fecha" type="datetime-local" required className={`${fieldControlClass} block w-56`} /></label>
            <label className="text-xs">Motivo (obligatorio)<input name="motivo" required className={`${fieldControlClass} block w-64`} /></label>
            <SubmitButton variant="default" pendingText="Reprogramando…">Reprogramar</SubmitButton>
          </form>
        ) : null}

        {puedeRealizar ? (
          <form action={realAction} className="flex flex-col gap-2">
            <h4 className="text-xs font-semibold text-muted">Marcar como realizada</h4>
            <input type="hidden" name="id" value={reunion.id} />
            <label className="text-xs">Resultado (obligatorio)<textarea name="resultado" rows={3} className={`${fieldControlClass} block w-full`} /></label>
            <label className="text-xs">Próxima fecha<input name="proximaFecha" type="datetime-local" className={`${fieldControlClass} block w-64`} /></label>
            <div><SubmitButton variant="default" pendingText="Guardando…">Marcar como realizada</SubmitButton></div>
            {realErr ? <Alert variant="error">{realErr}</Alert> : null}
          </form>
        ) : null}

        {reunion.estado !== "CANCELADA" && reunion.estado !== "REALIZADA" ? (
          <form action={cancAction} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="id" value={reunion.id} />
            <label className="text-xs">Motivo de cancelación<input name="motivo" required className={`${fieldControlClass} block w-64`} /></label>
            <SubmitButton variant="danger" pendingText="Cancelando…">Cancelar reunión</SubmitButton>
          </form>
        ) : null}

        {flujoErr ? <Alert variant="error">{flujoErr}</Alert> : null}
      </div>
    </div>
  );
}
