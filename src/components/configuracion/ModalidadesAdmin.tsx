"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import {
  createModalidadAction,
  deleteModalidadAction,
  updateModalidadAction,
} from "@/modules/configuracion/actions/crm-config-actions";
import type { ModalidadRow } from "@/modules/configuracion/repositories/crm-config-repository";
import type { ActionResult } from "@/types";

function errOf(s: ActionResult | undefined) {
  return s && !s.ok ? s.error.message : undefined;
}

function Row({ row }: { row: ModalidadRow }) {
  const [state, action] = useActionState(updateModalidadAction, undefined);
  const err = errOf(state);
  return (
    <li className="flex flex-col gap-1 rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
      <form action={action} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="id" value={row.id} />
        <span className="rounded bg-zinc-100 px-2 py-1 font-mono text-xs dark:bg-zinc-800">{row.code}</span>
        <label className="text-xs">Nombre<input name="nombre" defaultValue={row.nombre} className={`${fieldControlClass} block w-44`} /></label>
        <label className="text-xs">Orden<input name="orden" type="number" defaultValue={row.orden} className={`${fieldControlClass} block w-20`} /></label>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="requiereUbicacion" defaultChecked={row.requiereUbicacion} /> Requiere ubicación</label>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="activo" defaultChecked={row.activo} /> Activo</label>
        <SubmitButton variant="default" pendingText="…">Guardar</SubmitButton>
      </form>
      <ConfirmSubmit action={deleteModalidadAction} hidden={{ id: row.id }} label="Eliminar" variant="danger" confirm={{ question: "¿Eliminar modalidad?", confirmLabel: "Sí" }} />
      {err ? <Alert variant="error">{err}</Alert> : null}
    </li>
  );
}

export function ModalidadesAdmin({ rows }: { rows: ModalidadRow[] }) {
  const [createState, createAction] = useActionState(createModalidadAction, undefined);
  const createErr = errOf(createState);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Modalidades de reunión</h2>
      <ul className="flex flex-col gap-2">
        {rows.map((r) => <Row key={r.id} row={r} />)}
        {rows.length === 0 ? <li className="text-sm text-zinc-500">No hay modalidades.</li> : null}
      </ul>
      <form action={createAction} className="flex flex-wrap items-end gap-2 rounded-md border border-dashed border-zinc-300 p-3 dark:border-zinc-700">
        <label className="text-xs">Código<input name="code" placeholder="PRESENCIAL" className={`${fieldControlClass} block w-40`} /></label>
        <label className="text-xs">Nombre<input name="nombre" placeholder="Reunión presencial" className={`${fieldControlClass} block w-44`} /></label>
        <label className="text-xs">Orden<input name="orden" type="number" defaultValue={0} className={`${fieldControlClass} block w-20`} /></label>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="requiereUbicacion" /> Requiere ubicación</label>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="activo" defaultChecked /> Activo</label>
        <SubmitButton pendingText="Creando…">Agregar modalidad</SubmitButton>
      </form>
      {createErr ? <Alert variant="error">{createErr}</Alert> : null}
    </section>
  );
}
