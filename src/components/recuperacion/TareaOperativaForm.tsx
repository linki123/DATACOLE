"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { actualizarTareaOperativaAction } from "@/modules/recuperacion/actions/plan-actions";
import type { TareaItem } from "@/modules/recuperacion/types";

/**
 * Edición OPERATIVA de una tarea (para asesores): estado, responsable, acuerdos,
 * próxima acción/fecha y observaciones. El título y el peso son de la plantilla y
 * se muestran como solo lectura (no se pueden alterar). La estructura solo la
 * administra jefatura.
 */
export function TareaOperativaForm({
  planId,
  tarea,
  estados,
  usuarios,
}: {
  planId: string;
  tarea: TareaItem;
  estados: { id: string; nombre: string }[];
  usuarios: { id: string; name: string }[];
}) {
  const [state, formAction] = useActionState(actualizarTareaOperativaAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  const ok = state?.ok === true;
  const fecha = tarea.proximaFecha ? tarea.proximaFecha.toISOString().slice(0, 10) : "";

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="planId" value={planId} />
      <input type="hidden" name="tareaId" value={tarea.id} />

      <p className="text-xs text-zinc-500">Título y peso definidos por la plantilla (solo lectura): <span className="font-medium text-zinc-700 dark:text-zinc-300">{tarea.titulo}</span> · peso {tarea.peso}</p>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="text-xs">Estado
          <select name="estadoTareaId" defaultValue={tarea.estadoTareaId ?? ""} className={`${fieldControlClass} block w-full`}>
            <option value="">Sin estado</option>
            {estados.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
          </select>
        </label>
        <label className="text-xs">Responsable
          <select name="responsableUserId" defaultValue={tarea.responsableUserId ?? ""} className={`${fieldControlClass} block w-full`}>
            <option value="">Sin responsable</option>
            {usuarios.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </label>
        <label className="text-xs">Próxima fecha
          <input name="proximaFecha" type="date" defaultValue={fecha} className={`${fieldControlClass} block w-full`} />
        </label>
        <label className="text-xs">Próxima acción
          <input name="proximaAccion" defaultValue={tarea.proximaAccion ?? ""} className={`${fieldControlClass} block w-full`} />
        </label>
        <label className="text-xs sm:col-span-2">Acuerdos
          <textarea name="acuerdos" defaultValue={tarea.acuerdos ?? ""} rows={2} className={`${fieldControlClass} block w-full`} />
        </label>
        <label className="text-xs sm:col-span-2">Observaciones
          <textarea name="observaciones" defaultValue={tarea.observaciones ?? ""} rows={2} className={`${fieldControlClass} block w-full`} />
        </label>
      </div>

      <div><SubmitButton variant="default" pendingText="Guardando…">Guardar avance operativo</SubmitButton></div>
      {err ? <Alert variant="error">{err}</Alert> : null}
      {ok ? <Alert variant="success">Tarea actualizada.</Alert> : null}
    </form>
  );
}
