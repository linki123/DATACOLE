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
  submitLabel: string;
};

/**
 * Formulario ESTRUCTURAL de un criterio (jefatura): solo título, peso y descripción. El estado
 * del criterio (completado/comentario) NO se edita aquí, sino en la checklist. Sin selector de
 * responsable, estado, fechas ni acuerdos. Usa etiquetas que envuelven el control (sin `id`)
 * para repetirse en la misma página sin colisión de identificadores.
 */
export function TareaForm({ action, planId, planInduccionId, tarea, submitLabel }: Props) {
  const [state, formAction] = useActionState(action, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  const ok = state?.ok === true;

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="planId" value={planId} />
      {planInduccionId ? <input type="hidden" name="planInduccionId" value={planInduccionId} /> : null}
      {tarea ? <input type="hidden" name="tareaId" value={tarea.id} /> : null}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <label className="text-xs sm:col-span-2">
          Título del criterio
          <input name="titulo" defaultValue={tarea?.titulo ?? ""} className={`${fieldControlClass} block w-full`} />
        </label>
        <label className="text-xs">
          Peso
          <input name="peso" type="number" min={1} defaultValue={tarea?.peso ?? 1} className={`${fieldControlClass} block w-full`} />
        </label>
        <label className="text-xs sm:col-span-3">
          Descripción
          <textarea name="descripcion" defaultValue={tarea?.descripcion ?? ""} rows={2} className={`${fieldControlClass} block w-full`} />
        </label>
      </div>

      <div>
        <SubmitButton variant="default" pendingText="Guardando…">{submitLabel}</SubmitButton>
      </div>
      {err ? <Alert variant="error">{err}</Alert> : null}
      {ok ? <Alert variant="success">Criterio guardado.</Alert> : null}
    </form>
  );
}
