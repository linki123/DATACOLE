"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { agregarInduccionAction } from "@/modules/recuperacion/actions/plan-actions";

export function AgregarInduccionForm({ planId, inducciones }: { planId: string; inducciones: { id: string; nombre: string }[] }) {
  const [state, action] = useActionState(agregarInduccionAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;

  if (inducciones.length === 0) {
    return <p className="text-sm text-zinc-500">No hay inducciones activas en el catálogo. Crea alguna en Configuración.</p>;
  }

  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="planId" value={planId} />
      <label className="text-xs">
        Inducción
        <select name="induccionId" defaultValue="" className={`${fieldControlClass} block w-56`}>
          <option value="" disabled>
            Selecciona…
          </option>
          {inducciones.map((i) => (
            <option key={i.id} value={i.id}>
              {i.nombre}
            </option>
          ))}
        </select>
      </label>
      <SubmitButton variant="default" pendingText="Agregando…">Agregar inducción</SubmitButton>
      {err ? <Alert variant="error">{err}</Alert> : null}
    </form>
  );
}
