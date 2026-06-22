"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import {
  createEstadoColegioAction,
  eliminarEstadoColegioAction,
  updateEstadoColegioAction,
} from "@/modules/configuracion/actions/estado-colegio-actions";
import type { EstadoAdminRow } from "@/modules/configuracion/repositories/estado-repository";

function CrearEstado() {
  const [state, action] = useActionState(createEstadoColegioAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  const fe = state && !state.ok ? state.error.fieldErrors : undefined;
  const ok = state?.ok === true;
  return (
    <section className="flex flex-col gap-2 rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
      <h2 className="text-base font-medium">Nuevo estado</h2>
      <form action={action} className="flex flex-wrap items-end gap-2">
        <label className="text-xs">Código (estable)
          <input name="code" className={`${fieldControlClass} block w-36`} placeholder="EN_RIESGO" />
        </label>
        <label className="text-xs">Nombre
          <input name="nombre" className={`${fieldControlClass} block w-44`} />
        </label>
        <label className="text-xs">Descripción
          <input name="descripcion" className={`${fieldControlClass} block w-56`} />
        </label>
        <label className="text-xs">Orden
          <input name="orden" type="number" min={0} defaultValue={0} className={`${fieldControlClass} block w-20`} />
        </label>
        <SubmitButton>Crear</SubmitButton>
        {ok ? <span className="text-xs text-green-600 dark:text-green-400">Creado.</span> : null}
      </form>
      {fe?.code?.[0] ? <p className="text-xs text-red-600">{fe.code[0]}</p> : null}
      {err ? <Alert variant="error">{err}</Alert> : null}
    </section>
  );
}

function FilaEstado({ row }: { row: EstadoAdminRow }) {
  const [state, action] = useActionState(updateEstadoColegioAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  const ok = state?.ok === true;
  return (
    <li className="flex flex-col gap-1 rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
      <form action={action} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="id" value={row.id} />
        <span className="min-w-28 font-mono text-xs text-zinc-500">{row.code}</span>
        <label className="text-xs">Nombre
          <input name="nombre" defaultValue={row.nombre} className={`${fieldControlClass} block w-44`} />
        </label>
        <label className="text-xs">Descripción
          <input name="descripcion" defaultValue={row.descripcion ?? ""} className={`${fieldControlClass} block w-56`} />
        </label>
        <label className="text-xs">Orden
          <input name="orden" type="number" min={0} defaultValue={row.orden} className={`${fieldControlClass} block w-20`} />
        </label>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="activo" defaultChecked={row.activo} /> Activo</label>
        <span className="rounded bg-zinc-100 px-1 text-[10px] dark:bg-zinc-800">en uso: {row.enUso}</span>
        <SubmitButton variant="default" pendingText="…">Guardar</SubmitButton>
        {ok ? <span className="text-xs text-green-600 dark:text-green-400">Guardado.</span> : null}
        <ConfirmSubmit
          action={eliminarEstadoColegioAction}
          label="Eliminar"
          variant="danger"
          hidden={{ id: row.id }}
          disabled={row.enUso > 0}
          confirm={{ question: "¿Eliminar este estado?", confirmLabel: "Sí, eliminar" }}
        />
      </form>
      {row.enUso > 0 ? (
        <p className="text-xs text-amber-600 dark:text-amber-400">
          En uso por {row.enUso} colegio(s): no se puede eliminar. Desactivarlo lo oculta solo para nuevas selecciones (no reasigna colegios).
        </p>
      ) : null}
      {err ? <Alert variant="error">{err}</Alert> : null}
    </li>
  );
}

export function EstadoColegioAdmin({ rows }: { rows: EstadoAdminRow[] }) {
  return (
    <div className="flex flex-col gap-4">
      <CrearEstado />
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Estados operativos</h2>
        <p className="text-sm text-zinc-500">
          El código es estable (no cambia al editar el nombre). No se puede eliminar un estado en uso;
          desactivarlo lo conserva en sus colegios actuales pero deja de ofrecerse para nuevos.
        </p>
        {rows.length === 0 ? (
          <p className="text-sm text-zinc-500">Sin estados.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {rows.map((r) => <FilaEstado key={r.id} row={r} />)}
          </ul>
        )}
      </section>
    </div>
  );
}
