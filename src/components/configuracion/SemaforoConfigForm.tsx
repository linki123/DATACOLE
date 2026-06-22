"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { FormField, fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { updateSemaforoConfigAction } from "@/modules/configuracion/actions/semaforo-config-actions";

/**
 * Configuración del umbral del semáforo de carga de asesores. El cálculo es una
 * función pura; aquí solo se ajusta el porcentaje (1–99) a partir del cual un
 * asesor pasa a estado «próximo al límite».
 */
export function SemaforoConfigForm({ umbralProximoPorcentaje }: { umbralProximoPorcentaje: number }) {
  const [state, action] = useActionState(updateSemaforoConfigAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  const fieldErr = state && !state.ok ? state.error.fieldErrors?.umbralProximoPorcentaje?.[0] : undefined;
  const ok = state?.ok === true;
  return (
    <section className="flex max-w-md flex-col gap-3">
      <h2 className="text-lg font-medium">Semáforo de carga</h2>
      <p className="text-sm text-zinc-500">
        Tres estados: <strong>disponible</strong> (&lt; umbral), <strong>próximo al límite</strong>
        {" "}(≥ umbral y &lt; 100%) y <strong>completo</strong> (≥ 100% del máximo del asesor).
      </p>
      <form action={action} className="flex flex-col gap-3">
        <FormField label="Umbral «próximo» (% del máximo)" name="umbralProximoPorcentaje" error={fieldErr} hint="Entero entre 1 y 99. Ej.: 90 → con máximo 50, «próximo» desde 45.">
          <input
            id="umbralProximoPorcentaje"
            name="umbralProximoPorcentaje"
            type="number"
            min={1}
            max={99}
            defaultValue={umbralProximoPorcentaje}
            className={`${fieldControlClass} w-32`}
          />
        </FormField>
        <div className="flex items-center gap-2">
          <SubmitButton>Guardar</SubmitButton>
          {ok ? <span className="text-xs text-green-600 dark:text-green-400">Guardado.</span> : null}
        </div>
      </form>
      {err ? <Alert variant="error">{err}</Alert> : null}
    </section>
  );
}
