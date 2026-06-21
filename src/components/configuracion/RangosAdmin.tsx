"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import {
  createRangoAction,
  deleteRangoAction,
  saveRangosAction,
} from "@/modules/configuracion/actions/diagnostico-config-actions";
import type { RangoRow } from "@/modules/configuracion/repositories/diagnostico-config-repository";
import type { ActionResult } from "@/types";

function errOf(s: ActionResult | undefined) {
  return s && !s.ok ? s.error.message : undefined;
}

export function RangosAdmin({ rows }: { rows: RangoRow[] }) {
  const [saveState, saveAction] = useActionState(saveRangosAction, undefined);
  const [createState, createAction] = useActionState(createRangoAction, undefined);
  const saveErr = errOf(saveState);
  const createErr = errOf(createState);
  const ids = rows.map((r) => r.id).join(",");

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Rangos de salud</h2>
      <p className="text-sm text-zinc-500">
        El conjunto ACTIVO debe cubrir 0.00–100.00 sin huecos ni solapes (pasos de 0.01). Se valida al guardar.
      </p>

      <form action={saveAction} className="flex flex-col gap-2">
        <input type="hidden" name="ids" value={ids} />
        {rows.map((r) => (
          <div key={r.id} className="flex flex-wrap items-end gap-2 rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
            <span className="rounded bg-zinc-100 px-2 py-1 font-mono text-xs dark:bg-zinc-800">{r.code}</span>
            <label className="text-xs">
              Nombre
              <input name={`rango-${r.id}-nombre`} defaultValue={r.nombre} className={`${fieldControlClass} block w-36`} />
            </label>
            <label className="text-xs">
              Mín %
              <input name={`rango-${r.id}-min`} type="number" step="0.01" defaultValue={r.min.toFixed(2)} className={`${fieldControlClass} block w-24`} />
            </label>
            <label className="text-xs">
              Máx %
              <input name={`rango-${r.id}-max`} type="number" step="0.01" defaultValue={r.max.toFixed(2)} className={`${fieldControlClass} block w-24`} />
            </label>
            <label className="text-xs">
              Orden
              <input name={`rango-${r.id}-orden`} type="number" defaultValue={r.orden} className={`${fieldControlClass} block w-20`} />
            </label>
            <label className="flex items-center gap-1 text-sm">
              <input type="checkbox" name={`rango-${r.id}-activo`} defaultChecked={r.activo} /> Activo
            </label>
            <ConfirmSubmit
              action={deleteRangoAction}
              hidden={{ id: r.id }}
              label="Eliminar"
              variant="danger"
              confirm={{ question: "¿Eliminar este rango?", confirmLabel: "Sí, eliminar" }}
            />
          </div>
        ))}
        {rows.length > 0 ? <SubmitButton pendingText="Guardando…">Guardar rangos</SubmitButton> : <p className="text-sm text-zinc-500">No hay rangos.</p>}
      </form>
      {saveErr ? <Alert variant="error">{saveErr}</Alert> : null}

      <form action={createAction} className="flex flex-wrap items-end gap-2 rounded-md border border-dashed border-zinc-300 p-3 dark:border-zinc-700">
        <p className="w-full text-xs text-zinc-500">Un rango nuevo se crea inactivo; actívalo y ajusta sus límites en el bloque de arriba.</p>
        <label className="text-xs">
          Código
          <input name="code" placeholder="EXCELENTE" className={`${fieldControlClass} block w-40`} />
        </label>
        <label className="text-xs">
          Nombre
          <input name="nombre" placeholder="Excelente" className={`${fieldControlClass} block w-36`} />
        </label>
        <label className="text-xs">
          Mín %
          <input name="min" type="number" step="0.01" defaultValue="0.00" className={`${fieldControlClass} block w-24`} />
        </label>
        <label className="text-xs">
          Máx %
          <input name="max" type="number" step="0.01" defaultValue="0.00" className={`${fieldControlClass} block w-24`} />
        </label>
        <label className="text-xs">
          Orden
          <input name="orden" type="number" defaultValue={0} className={`${fieldControlClass} block w-20`} />
        </label>
        <SubmitButton pendingText="Creando…">Agregar rango</SubmitButton>
      </form>
      {createErr ? <Alert variant="error">{createErr}</Alert> : null}
    </section>
  );
}
