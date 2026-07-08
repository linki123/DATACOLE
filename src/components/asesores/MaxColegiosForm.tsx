"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { actualizarMaxColegiosAction } from "@/modules/asesores/actions/asesor-actions";

/**
 * Edita el límite de colegios asignables de un asesor (`maxColegios`). La regla real
 * se aplica en el servidor (servicio + RBAC + auditoría); este formulario solo captura.
 */
export function MaxColegiosForm({
  asesorProfileId,
  maxColegios,
  usados,
}: {
  asesorProfileId: string;
  maxColegios: number;
  usados: number;
}) {
  const [state, action] = useActionState(actualizarMaxColegiosAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  const ok = state?.ok === true;
  return (
    <form action={action} className="flex max-w-sm flex-col gap-3">
      <input type="hidden" name="asesorProfileId" value={asesorProfileId} />
      <label className="flex flex-col gap-1 text-sm">
        Máximo de colegios asignables
        <input
          type="number"
          name="maxColegios"
          min={1}
          step={1}
          defaultValue={maxColegios}
          required
          className={`${fieldControlClass} w-32`}
        />
      </label>
      <p className="text-xs text-muted">
        Actualmente tiene {usados} colegio(s) asignado(s). Un valor por debajo de esa cifra no elimina asignaciones
        existentes, pero impedirá nuevas hasta reducir la carga.
      </p>
      {err ? <Alert variant="error">{err}</Alert> : null}
      {ok ? <Alert variant="success">Límite actualizado.</Alert> : null}
      <SubmitButton pendingText="Guardando…">Guardar límite</SubmitButton>
    </form>
  );
}
