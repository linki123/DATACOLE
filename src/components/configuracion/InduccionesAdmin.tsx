"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import {
  createInduccionAction,
  createTareaInduccionAction,
  deleteInduccionAction,
  deleteTareaInduccionAction,
  updateInduccionAction,
  updateTareaInduccionAction,
} from "@/modules/configuracion/actions/recuperacion-config-actions";
import type { InduccionRow } from "@/modules/configuracion/repositories/recuperacion-config-repository";
import type { ActionResult } from "@/types";

function errOf(s: ActionResult | undefined) {
  return s && !s.ok ? s.error.message : undefined;
}

function TareaPlantillaRow({ tarea }: { tarea: InduccionRow["tareas"][number] }) {
  const [state, action] = useActionState(updateTareaInduccionAction, undefined);
  const err = errOf(state);
  return (
    <li className="flex flex-col gap-1 rounded-md border border-zinc-200 p-2 dark:border-zinc-800">
      <form action={action} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="id" value={tarea.id} />
        <label className="text-xs">
          Título
          <input name="titulo" defaultValue={tarea.titulo} className={`${fieldControlClass} block w-56`} />
        </label>
        <label className="text-xs">
          Peso
          <input name="peso" type="number" min={1} defaultValue={tarea.peso} className={`${fieldControlClass} block w-20`} />
        </label>
        <label className="text-xs">
          Orden
          <input name="orden" type="number" defaultValue={tarea.orden} className={`${fieldControlClass} block w-20`} />
        </label>
        <SubmitButton variant="default" pendingText="…">Guardar</SubmitButton>
      </form>
      <ConfirmSubmit
        action={deleteTareaInduccionAction}
        hidden={{ id: tarea.id }}
        label="Eliminar tarea"
        variant="danger"
        confirm={{ question: "¿Eliminar esta tarea plantilla?", confirmLabel: "Sí" }}
      />
      {err ? <Alert variant="error">{err}</Alert> : null}
    </li>
  );
}

function CrearTareaPlantilla({ induccionId }: { induccionId: string }) {
  const [state, action] = useActionState(createTareaInduccionAction, undefined);
  const err = errOf(state);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2 rounded-md border border-dashed border-zinc-300 p-2 dark:border-zinc-700">
      <input type="hidden" name="induccionId" value={induccionId} />
      <label className="text-xs">
        Título
        <input name="titulo" placeholder="Capacitación inicial" className={`${fieldControlClass} block w-56`} />
      </label>
      <label className="text-xs">
        Peso
        <input name="peso" type="number" min={1} defaultValue={1} className={`${fieldControlClass} block w-20`} />
      </label>
      <label className="text-xs">
        Orden
        <input name="orden" type="number" defaultValue={0} className={`${fieldControlClass} block w-20`} />
      </label>
      <SubmitButton pendingText="…">Agregar tarea</SubmitButton>
      {err ? <Alert variant="error">{err}</Alert> : null}
    </form>
  );
}

function InduccionItem({ row }: { row: InduccionRow }) {
  const [state, action] = useActionState(updateInduccionAction, undefined);
  const err = errOf(state);
  return (
    <li className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
      <form action={action} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="id" value={row.id} />
        <span className="rounded bg-zinc-100 px-2 py-1 font-mono text-xs dark:bg-zinc-800">{row.code}</span>
        <label className="text-xs">
          Nombre
          <input name="nombre" defaultValue={row.nombre} className={`${fieldControlClass} block w-56`} />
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
      <ConfirmSubmit
        action={deleteInduccionAction}
        hidden={{ id: row.id }}
        label="Eliminar inducción"
        variant="danger"
        confirm={{ question: "¿Eliminar la inducción y sus tareas plantilla?", confirmLabel: "Sí, eliminar" }}
      />
      {err ? <Alert variant="error">{err}</Alert> : null}

      <details className="rounded-md bg-zinc-50 p-2 dark:bg-zinc-900/40">
        <summary className="cursor-pointer text-sm font-medium">Tareas plantilla ({row.tareas.length})</summary>
        <ul className="mt-2 flex flex-col gap-2">
          {row.tareas.map((t) => (
            <TareaPlantillaRow key={t.id} tarea={t} />
          ))}
        </ul>
        <div className="mt-2">
          <CrearTareaPlantilla induccionId={row.id} />
        </div>
      </details>
    </li>
  );
}

export function InduccionesAdmin({ rows }: { rows: InduccionRow[] }) {
  const [createState, createAction] = useActionState(createInduccionAction, undefined);
  const createErr = errOf(createState);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Inducciones (catálogo)</h2>
      <p className="text-sm text-zinc-500">
        Al agregar una inducción a un plan se copian su nombre y sus tareas plantilla; las instancias no dependen de cambios
        posteriores en el catálogo.
      </p>
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <InduccionItem key={r.id} row={r} />
        ))}
        {rows.length === 0 ? <li className="text-sm text-zinc-500">No hay inducciones.</li> : null}
      </ul>
      <form action={createAction} className="flex flex-wrap items-end gap-2 rounded-md border border-dashed border-zinc-300 p-3 dark:border-zinc-700">
        <label className="text-xs">
          Código
          <input name="code" placeholder="ONBOARDING" className={`${fieldControlClass} block w-44`} />
        </label>
        <label className="text-xs">
          Nombre
          <input name="nombre" placeholder="Onboarding inicial" className={`${fieldControlClass} block w-56`} />
        </label>
        <label className="text-xs">
          Orden
          <input name="orden" type="number" defaultValue={0} className={`${fieldControlClass} block w-20`} />
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" name="activo" defaultChecked /> Activo
        </label>
        <SubmitButton pendingText="Creando…">Agregar inducción</SubmitButton>
      </form>
      {createErr ? <Alert variant="error">{createErr}</Alert> : null}
    </section>
  );
}
