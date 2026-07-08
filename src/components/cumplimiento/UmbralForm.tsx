"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { configurarUmbralAction } from "@/modules/cumplimiento/actions/cumplimiento-actions";

/** Formulario para configurar el umbral diario de cumplimiento (mínimo 1, sin máximo). */
export function UmbralForm({ umbralDiario }: { umbralDiario: number }) {
  const [state, action] = useActionState(configurarUmbralAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  const ok = state?.ok === true;
  return (
    <form action={action} className="flex max-w-sm flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm">
        Umbral diario (reuniones realizadas para calificar «Bueno»)
        <input type="number" name="umbralDiario" min={1} step={1} defaultValue={umbralDiario} required className={`${fieldControlClass} w-32`} />
      </label>
      <p className="text-xs text-muted">No existe máximo: superar el objetivo no penaliza. Por debajo se muestra «En progreso» o «Requiere atención».</p>
      {err ? <Alert variant="error">{err}</Alert> : null}
      {ok ? <Alert variant="success">Umbral actualizado.</Alert> : null}
      <SubmitButton pendingText="Guardando…">Guardar</SubmitButton>
    </form>
  );
}
