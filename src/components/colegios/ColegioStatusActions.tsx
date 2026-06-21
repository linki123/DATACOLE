"use client";

import { useActionState } from "react";
import { setColegioActiveAction } from "@/modules/colegios/actions/set-colegio-active";
import { softDeleteColegioAction } from "@/modules/colegios/actions/soft-delete-colegio";
import type { ActionResult } from "@/types";

type Props = { id: string; activo: boolean };

export function ColegioStatusActions({ id, activo }: Props) {
  const [activeState, activeAction, activePending] = useActionState<ActionResult | undefined, FormData>(
    setColegioActiveAction,
    undefined,
  );
  const [deleteState, deleteAction, deletePending] = useActionState<ActionResult | undefined, FormData>(
    softDeleteColegioAction,
    undefined,
  );

  const error =
    (activeState && !activeState.ok ? activeState.error.message : undefined) ??
    (deleteState && !deleteState.ok ? deleteState.error.message : undefined);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <form action={activeAction}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="activo" value={activo ? "false" : "true"} />
          <button
            type="submit"
            disabled={activePending}
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300"
          >
            {activo ? "Desactivar" : "Activar"}
          </button>
        </form>
        <form action={deleteAction}>
          <input type="hidden" name="id" value={id} />
          <button
            type="submit"
            disabled={deletePending}
            className="rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/60 dark:text-red-400"
          >
            Eliminar (lógico)
          </button>
        </form>
      </div>
      {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
    </div>
  );
}
