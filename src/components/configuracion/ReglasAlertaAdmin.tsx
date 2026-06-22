"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { updateReglaAlertaAction } from "@/modules/configuracion/actions/alerta-config-actions";
import type { ReglaConfigRow } from "@/modules/alertas/repositories/alerta-repository";
import { TIPO_ALERTA_LABEL, TIPOS_CON_ANTICIPACION } from "@/modules/alertas/tipos";

function Row({ row }: { row: ReglaConfigRow }) {
  const [state, action] = useActionState(updateReglaAlertaAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  const ok = state?.ok === true;
  const usaAnticipacion = TIPOS_CON_ANTICIPACION.has(row.tipo);
  return (
    <li className="flex flex-col gap-1 rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
      <form action={action} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="tipo" value={row.tipo} />
        <span className="min-w-56 text-sm font-medium">{TIPO_ALERTA_LABEL[row.tipo]}</span>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="activa" defaultChecked={row.activa} /> Activa</label>
        {usaAnticipacion ? (
          <label className="text-xs">Anticipación (h)
            <input name="anticipacionHoras" type="number" min={0} defaultValue={row.anticipacionHoras ?? 0} className={`${fieldControlClass} block w-24`} />
          </label>
        ) : (
          <span className="text-xs text-zinc-500">sin ventana previa</span>
        )}
        <label className="text-xs">Severidad
          <select name="severidad" defaultValue={row.severidad} className={`${fieldControlClass} block w-36`}>
            <option value="INFO">Info</option>
            <option value="ADVERTENCIA">Advertencia</option>
            <option value="CRITICA">Crítica</option>
          </select>
        </label>
        <label className="text-xs">Orden<input name="orden" type="number" defaultValue={row.orden} className={`${fieldControlClass} block w-20`} /></label>
        <SubmitButton variant="default" pendingText="…">Guardar</SubmitButton>
        {ok ? <span className="text-xs text-green-600 dark:text-green-400">Guardado.</span> : null}
      </form>
      {err ? <Alert variant="error">{err}</Alert> : null}
    </li>
  );
}

export function ReglasAlertaAdmin({ rows }: { rows: ReglaConfigRow[] }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Reglas de alerta</h2>
      <p className="text-sm text-zinc-500">
        Activa/desactiva cada tipo y ajusta la ventana previa de las alertas «por vencer». Una regla
        desactivada no genera nuevas alertas. Los tipos son códigos estables.
      </p>
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <Row key={r.id} row={r} />
        ))}
      </ul>
    </section>
  );
}
