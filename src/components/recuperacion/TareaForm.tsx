"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { TareaItem } from "@/modules/recuperacion/types";
import type { ActionResult } from "@/types";

type Props = {
  action: (prev: ActionResult | undefined, fd: FormData) => Promise<ActionResult>;
  planId: string;
  planInduccionId?: string;
  tarea?: TareaItem;
  estados: { id: string; nombre: string }[];
  usuarios: { id: string; name: string }[];
  submitLabel: string;
};

/**
 * Formulario de tarea (crear o editar). Usa etiquetas que envuelven el control
 * (sin `id`) para poder repetirse en la misma página sin colisión de identificadores.
 */
export function TareaForm({ action, planId, planInduccionId, tarea, estados, usuarios, submitLabel }: Props) {
  const [state, formAction] = useActionState(action, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  const ok = state?.ok === true;
  const fecha = tarea?.proximaFecha ? tarea.proximaFecha.toISOString().slice(0, 10) : "";

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="planId" value={planId} />
      {planInduccionId ? <input type="hidden" name="planInduccionId" value={planInduccionId} /> : null}
      {tarea ? <input type="hidden" name="tareaId" value={tarea.id} /> : null}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="text-xs sm:col-span-2">
          Título
          <input name="titulo" defaultValue={tarea?.titulo ?? ""} className={`${fieldControlClass} block w-full`} />
        </label>
        <label className="text-xs">
          Peso
          <input name="peso" type="number" min={1} defaultValue={tarea?.peso ?? 1} className={`${fieldControlClass} block w-full`} />
        </label>
        <label className="text-xs">
          Estado
          <select name="estadoTareaId" defaultValue={tarea?.estadoTareaId ?? ""} className={`${fieldControlClass} block w-full`}>
            <option value="">Sin estado</option>
            {estados.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs">
          Responsable
          <select name="responsableUserId" defaultValue={tarea?.responsableUserId ?? ""} className={`${fieldControlClass} block w-full`}>
            <option value="">Sin responsable</option>
            {usuarios.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs">
          Próxima fecha
          <input name="proximaFecha" type="date" defaultValue={fecha} className={`${fieldControlClass} block w-full`} />
        </label>
        <label className="text-xs sm:col-span-2">
          Próxima acción
          <input name="proximaAccion" defaultValue={tarea?.proximaAccion ?? ""} className={`${fieldControlClass} block w-full`} />
        </label>
        <label className="text-xs sm:col-span-2">
          Acuerdos
          <textarea name="acuerdos" defaultValue={tarea?.acuerdos ?? ""} rows={2} className={`${fieldControlClass} block w-full`} />
        </label>
        <label className="text-xs sm:col-span-2">
          Descripción
          <textarea name="descripcion" defaultValue={tarea?.descripcion ?? ""} rows={2} className={`${fieldControlClass} block w-full`} />
        </label>
        <label className="text-xs sm:col-span-2">
          Observaciones
          <textarea name="observaciones" defaultValue={tarea?.observaciones ?? ""} rows={2} className={`${fieldControlClass} block w-full`} />
        </label>
      </div>

      <div>
        <SubmitButton variant="default" pendingText="Guardando…">{submitLabel}</SubmitButton>
      </div>
      {err ? <Alert variant="error">{err}</Alert> : null}
      {ok ? <Alert variant="success">Tarea guardada.</Alert> : null}
    </form>
  );
}
