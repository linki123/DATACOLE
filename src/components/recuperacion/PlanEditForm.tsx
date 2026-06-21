"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { FormField, fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { actualizarPlanAction } from "@/modules/recuperacion/actions/plan-actions";
import type { PlanDetail } from "@/modules/recuperacion/types";

export function PlanEditForm({ plan, usuarios }: { plan: PlanDetail; usuarios: { id: string; name: string }[] }) {
  const [state, action] = useActionState(actualizarPlanAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  const ok = state?.ok === true;
  const fecha = plan.fechaObjetivo ? plan.fechaObjetivo.toISOString().slice(0, 10) : "";

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={plan.id} />
      <FormField label="Responsable" name="responsableUserId">
        <select id="responsableUserId" name="responsableUserId" defaultValue={plan.responsableUserId ?? ""} className={fieldControlClass}>
          <option value="">Sin responsable</option>
          {usuarios.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label="Objetivo" name="objetivo">
        <textarea id="objetivo" name="objetivo" defaultValue={plan.objetivo ?? ""} rows={2} className={fieldControlClass} />
      </FormField>
      <FormField label="Fecha objetivo" name="fechaObjetivo">
        <input id="fechaObjetivo" name="fechaObjetivo" type="date" defaultValue={fecha} className={fieldControlClass} />
      </FormField>
      <FormField label="Observaciones" name="observaciones">
        <textarea id="observaciones" name="observaciones" defaultValue={plan.observaciones ?? ""} rows={2} className={fieldControlClass} />
      </FormField>
      <div>
        <SubmitButton pendingText="Guardando…">Guardar plan</SubmitButton>
      </div>
      {err ? <Alert variant="error">{err}</Alert> : null}
      {ok ? <Alert variant="success">Plan actualizado.</Alert> : null}
    </form>
  );
}
