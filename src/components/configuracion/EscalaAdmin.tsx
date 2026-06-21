"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import {
  createCalificacionAction,
  deleteCalificacionAction,
  updateCalificacionAction,
} from "@/modules/configuracion/actions/diagnostico-config-actions";
import type { CalificacionRow } from "@/modules/configuracion/repositories/diagnostico-config-repository";
import type { ActionResult } from "@/types";

function errOf(state: ActionResult | undefined): string | undefined {
  return state && !state.ok ? state.error.message : undefined;
}

function EscalaRow({ row }: { row: CalificacionRow }) {
  const [state, action] = useActionState(updateCalificacionAction, undefined);
  const err = errOf(state);
  return (
    <li className="flex flex-col gap-1 rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
      <form action={action} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="id" value={row.id} />
        <span className="rounded bg-zinc-100 px-2 py-1 font-mono text-xs dark:bg-zinc-800">{row.code}</span>
        <label className="text-xs">
          Etiqueta
          <input name="etiqueta" defaultValue={row.etiqueta} className={`${fieldControlClass} block w-32`} />
        </label>
        <label className="text-xs">
          Valor
          <input name="valor" type="number" defaultValue={row.valor} className={`${fieldControlClass} block w-20`} />
        </label>
        <label className="text-xs">
          Orden
          <input name="orden" type="number" defaultValue={row.orden} className={`${fieldControlClass} block w-20`} />
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" name="activo" defaultChecked={row.activo} /> Activo
        </label>
        <SubmitButton variant="default" pendingText="…">Guardar</SubmitButton>
      </form>
      <div className="flex items-center gap-3">
        <ConfirmSubmit
          action={deleteCalificacionAction}
          hidden={{ id: row.id }}
          label="Eliminar"
          variant="danger"
          confirm={{ question: "¿Eliminar esta calificación?", confirmLabel: "Sí, eliminar" }}
        />
      </div>
      {err ? <Alert variant="error">{err}</Alert> : null}
    </li>
  );
}

export function EscalaAdmin({ rows }: { rows: CalificacionRow[] }) {
  const [createState, createAction] = useActionState(createCalificacionAction, undefined);
  const createErr = errOf(createState);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Calificaciones (escala)</h2>
      <p className="text-sm text-zinc-500">El valor máximo de la escala se obtiene de la calificación activa con mayor valor.</p>
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <EscalaRow key={r.id} row={r} />
        ))}
        {rows.length === 0 ? <li className="text-sm text-zinc-500">No hay calificaciones.</li> : null}
      </ul>
      <form action={createAction} className="flex flex-wrap items-end gap-2 rounded-md border border-dashed border-zinc-300 p-3 dark:border-zinc-700">
        <label className="text-xs">
          Código
          <input name="code" placeholder="AD" className={`${fieldControlClass} block w-24`} />
        </label>
        <label className="text-xs">
          Etiqueta
          <input name="etiqueta" placeholder="AD" className={`${fieldControlClass} block w-32`} />
        </label>
        <label className="text-xs">
          Valor
          <input name="valor" type="number" defaultValue={0} className={`${fieldControlClass} block w-20`} />
        </label>
        <label className="text-xs">
          Orden
          <input name="orden" type="number" defaultValue={0} className={`${fieldControlClass} block w-20`} />
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" name="activo" defaultChecked /> Activo
        </label>
        <SubmitButton pendingText="Creando…">Agregar calificación</SubmitButton>
      </form>
      {createErr ? <Alert variant="error">{createErr}</Alert> : null}
    </section>
  );
}
