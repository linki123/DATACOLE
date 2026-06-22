"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { registrarReporteAction } from "@/modules/recuperacion/actions/plan-actions";
import type { ReporteInduccionItem } from "@/modules/recuperacion/repositories/reporte-induccion-repository";

/**
 * Formulario de reporte VINCULADO a una inducción concreta (no es general). Cada
 * envío crea un nuevo registro (historial). Prefilla con el último reporte para
 * continuar el seguimiento. La evidencia mínima se exige al marcar «cierre».
 */
export function ReporteInduccionForm({
  planId,
  planInduccionId,
  responsableNombre,
  ultimo,
}: {
  planId: string;
  planInduccionId: string;
  responsableNombre: string | null;
  ultimo: ReporteInduccionItem | null;
}) {
  const [state, action] = useActionState(registrarReporteAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  const fe = state && !state.ok ? state.error.fieldErrors : undefined;
  const ok = state?.ok === true;

  return (
    <form action={action} className="flex flex-col gap-3 rounded-lg border border-sky-200 bg-sky-50/50 p-4 dark:border-sky-900/50 dark:bg-sky-950/10">
      <input type="hidden" name="planId" value={planId} />
      <input type="hidden" name="planInduccionId" value={planInduccionId} />

      <p className="text-xs text-zinc-600 dark:text-zinc-400">
        Evidencia mínima para cerrar: <span className="font-medium">Helpdesk · Captura o grabación · Acuerdos · Próxima acción · Próxima fecha</span>
      </p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="text-xs">
          <span className="block text-zinc-600 dark:text-zinc-400">Responsable (asesor asignado)</span>
          <span className={`${fieldControlClass} mt-0.5 block w-full bg-zinc-50 text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300`}>
            {responsableNombre ?? "Sin asesor asignado"}
          </span>
        </div>
        <label className="text-xs">Registro Helpdesk
          <input name="registroHelpdesk" defaultValue={ultimo?.registroHelpdesk ?? ""} className={`${fieldControlClass} block w-full`} />
        </label>
        <label className="text-xs">Captura (URL)
          <input name="capturaUrl" type="url" placeholder="https://…" defaultValue={ultimo?.capturaUrl ?? ""} className={`${fieldControlClass} block w-full`} />
        </label>
        <label className="text-xs">Grabación (URL)
          <input name="grabacionUrl" type="url" placeholder="https://…" defaultValue={ultimo?.grabacionUrl ?? ""} className={`${fieldControlClass} block w-full`} />
        </label>
        <label className="text-xs sm:col-span-2">Acuerdos de cierre
          <textarea name="acuerdosCierre" rows={2} defaultValue={ultimo?.acuerdosCierre ?? ""} className={`${fieldControlClass} block w-full`} />
        </label>
        <label className="text-xs">Próxima acción
          <input name="proximaAccion" defaultValue={ultimo?.proximaAccion ?? ""} className={`${fieldControlClass} block w-full`} />
          {fe?.proximaAccion?.[0] ? <span className="text-red-600">{fe.proximaAccion[0]}</span> : null}
        </label>
        <label className="text-xs">Próxima fecha
          <input name="proximaFecha" type="date" defaultValue={ultimo?.proximaFecha ? ultimo.proximaFecha.toISOString().slice(0, 10) : ""} className={`${fieldControlClass} block w-full`} />
          {fe?.proximaFecha?.[0] ? <span className="text-red-600">{fe.proximaFecha[0]}</span> : null}
        </label>
        <label className="text-xs sm:col-span-2">Observaciones
          <textarea name="observaciones" rows={2} defaultValue={ultimo?.observaciones ?? ""} className={`${fieldControlClass} block w-full`} />
        </label>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="cerrar" value="on" />
        Marcar como cierre de la inducción (requiere evidencia mínima y tareas al 100%)
      </label>

      <div><SubmitButton pendingText="Guardando…">Guardar reporte de inducción</SubmitButton></div>
      {ok ? <Alert variant="success">Reporte registrado.</Alert> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}
    </form>
  );
}
