"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { assignColegioAction } from "@/modules/asignaciones/actions/assign-colegio";
import type { ColegioAsignable } from "@/modules/colegios/types";
import type { ActionResult } from "@/types";

export function AssignColegioForm({
  asesorProfileId,
  colegios,
  completo,
}: {
  asesorProfileId: string;
  colegios: ColegioAsignable[];
  completo: boolean;
}) {
  const [state, formAction] = useActionState<ActionResult | undefined, FormData>(assignColegioAction, undefined);
  const error = state && !state.ok ? state.error.message : undefined;

  if (completo) {
    return (
      <p className="text-sm text-amber-700 dark:text-amber-400">
        El asesor alcanzó su capacidad máxima; desasigna un colegio para poder asignar otro.
      </p>
    );
  }
  if (colegios.length === 0) {
    return <p className="text-sm text-zinc-500">No hay colegios disponibles para asignar.</p>;
  }

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <div className="flex items-end gap-3">
        <input type="hidden" name="asesorProfileId" value={asesorProfileId} />
        <div className="flex flex-col gap-1">
          <label htmlFor="colegioId" className="text-sm font-medium">Colegio disponible</label>
          <select id="colegioId" name="colegioId" required defaultValue="" className={fieldControlClass}>
            <option value="" disabled>Selecciona…</option>
            {colegios.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
        </div>
        <SubmitButton pendingText="Asignando…">Asignar</SubmitButton>
      </div>
      {error ? <Alert variant="error">{error}</Alert> : null}
    </form>
  );
}
