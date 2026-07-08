"use client";

import { useActionState, useEffect } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { fieldControlClass } from "@/components/ui/FormField";
import { useToast } from "@/components/ui/Toast";
import { eliminarVinculoAction, guardarVinculoAction } from "@/modules/diagnosticos/actions/evolucion-actions";
import type { ActionResult } from "@/types";

type Opcion = { id: string; nombre: string };
const NOTAS = ["B", "A", "AD"];
const CONDICIONES: { key: string; label: string }[] = [
  { key: "tareaIniciada", label: "Tarea iniciada" },
  { key: "tareaCompleta", label: "Tarea completa" },
  { key: "reunionRealizada", label: "Reunión realizada" },
  { key: "reporteCompleto", label: "Reporte completo" },
  { key: "evidencia", label: "Evidencia" },
  { key: "conformidad", label: "Conformidad" },
];

/** Configura un vínculo criterio↔inducción y sus condiciones por nota (B/A/AD). */
export function VinculoEvolucionForm({ criterios, inducciones }: { criterios: Opcion[]; inducciones: Opcion[] }) {
  const [state, action] = useActionState<ActionResult<{ id: string }> | undefined, FormData>(guardarVinculoAction, undefined);
  const { toast } = useToast();
  useEffect(() => {
    if (state?.ok) toast({ variant: "success", title: "Vínculo guardado" });
    else if (state && !state.ok) toast({ variant: "error", title: state.error.message });
  }, [state, toast]);
  return (
    <form action={action} className="flex flex-col gap-3 rounded-lg border border-app-border p-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="text-xs">Criterio
          <select name="criterioId" required className={`${fieldControlClass} mt-1 block w-full`}><option value="">Selecciona…</option>{criterios.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
        </label>
        <label className="text-xs">Inducción
          <select name="induccionId" required className={`${fieldControlClass} mt-1 block w-full`}><option value="">Selecciona…</option>{inducciones.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}</select>
        </label>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-xs">
          <thead><tr className="text-left text-muted"><th className="p-1">Nota</th>{CONDICIONES.map((c) => <th key={c.key} className="p-1">{c.label}</th>)}</tr></thead>
          <tbody>
            {NOTAS.map((nota) => (
              <tr key={nota} className="border-t border-app-border">
                <td className="p-1 font-medium">{nota}</td>
                {CONDICIONES.map((c) => <td key={c.key} className="p-1 text-center"><input type="checkbox" name={`${nota}.${c.key}`} value="on" /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">Marca las condiciones requeridas para alcanzar cada nota. La nota más alta cuyas condiciones se cumplan será la vigente (nunca degrada).</p>
      <div><SubmitButton pendingText="Guardando…">Guardar vínculo</SubmitButton></div>
      {state && !state.ok ? <Alert variant="error">{state.error.message}</Alert> : null}
    </form>
  );
}

export function EliminarVinculoButton({ id }: { id: string }) {
  const [, action] = useActionState<ActionResult | undefined, FormData>(eliminarVinculoAction, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <Button variant="danger" type="submit">Quitar</Button>
    </form>
  );
}
