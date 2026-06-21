"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { cambiarAvanceAction } from "@/modules/recuperacion/actions/plan-actions";

export function AvanceForm({ planId, tareaId, avance }: { planId: string; tareaId: string; avance: number }) {
  const [state, action] = useActionState(cambiarAvanceAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  return (
    <form action={action} className="flex items-end gap-2">
      <input type="hidden" name="planId" value={planId} />
      <input type="hidden" name="tareaId" value={tareaId} />
      <label className="text-xs">
        Avance %
        <input name="avance" type="number" min={0} max={100} defaultValue={avance} className={`${fieldControlClass} block w-24`} />
      </label>
      <SubmitButton variant="default" pendingText="…">Actualizar</SubmitButton>
      {err ? <Alert variant="error">{err}</Alert> : null}
    </form>
  );
}
