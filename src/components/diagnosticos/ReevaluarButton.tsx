"use client";

import { useActionState, useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { reevaluarColegioAction } from "@/modules/diagnosticos/actions/evolucion-actions";
import type { ActionResult } from "@/types";

export function ReevaluarButton({ colegioId }: { colegioId: string }) {
  const [state, action] = useActionState<ActionResult<{ cambios: number; revisiones: number }> | undefined, FormData>(reevaluarColegioAction, undefined);
  const { toast } = useToast();
  useEffect(() => {
    if (state?.ok) toast({ variant: "success", title: "Diagnóstico re-evaluado", description: `${state.data.cambios} cambio(s), ${state.data.revisiones} en revisión.` });
    else if (state && !state.ok) toast({ variant: "error", title: state.error.message });
  }, [state, toast]);
  return (
    <form action={action}>
      <input type="hidden" name="colegioId" value={colegioId} />
      <Button variant="secondary" type="submit">Re-evaluar diagnóstico</Button>
    </form>
  );
}
