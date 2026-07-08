"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { registrarEvidenciaAction } from "@/modules/recuperacion/actions/plan-actions";

/**
 * Formulario COMPACTO para dejar constancia del trabajo de una inducción: un comentario
 * o resumen y un enlace opcional. La fecha y el usuario que registra se obtienen de forma
 * automática en el servidor (no hay selector de responsable, estado, fechas ni acuerdos).
 */
export function EvidenciaInduccionForm({ planId, planInduccionId }: { planId: string; planInduccionId: string }) {
  const [state, action] = useActionState(registrarEvidenciaAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  const fe = state && !state.ok ? state.error.fieldErrors : undefined;
  const ok = state?.ok === true;

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="planId" value={planId} />
      <input type="hidden" name="planInduccionId" value={planInduccionId} />

      <label className="text-xs">
        Comentario o resumen
        <textarea name="comentario" rows={3} required className={`${fieldControlClass} block w-full`} placeholder="Describe la evidencia o el trabajo realizado…" />
        {fe?.comentario?.[0] ? <span className="text-red-600">{fe.comentario[0]}</span> : null}
      </label>

      <label className="text-xs">
        Enlace (opcional)
        <input name="enlace" type="url" placeholder="https://…" className={`${fieldControlClass} block w-full`} />
        {fe?.enlace?.[0] ? <span className="text-red-600">{fe.enlace[0]}</span> : null}
      </label>

      <p className="text-xs text-muted">La fecha y el autor se registran automáticamente al guardar.</p>

      <div><SubmitButton pendingText="Guardando…">Guardar evidencia</SubmitButton></div>
      {ok ? <Alert variant="success">Evidencia registrada.</Alert> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}
    </form>
  );
}
