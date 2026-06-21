"use client";

import { useActionState } from "react";
import { setUserActiveAction } from "@/modules/usuarios/actions/set-user-active";
import { softDeleteUserAction } from "@/modules/usuarios/actions/soft-delete-user";
import type { ActionResult } from "@/types";

type Props = { id: string; isActive: boolean; isSelf: boolean };

export function UserStatusActions({ id, isActive, isSelf }: Props) {
  const [activeState, activeAction, activePending] = useActionState<ActionResult | undefined, FormData>(
    setUserActiveAction,
    undefined,
  );
  const [deleteState, deleteAction, deletePending] = useActionState<ActionResult | undefined, FormData>(
    softDeleteUserAction,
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
          <input type="hidden" name="active" value={isActive ? "false" : "true"} />
          <button
            type="submit"
            disabled={activePending || (isSelf && isActive)}
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300"
          >
            {isActive ? "Desactivar" : "Activar"}
          </button>
        </form>

        <form action={deleteAction}>
          <input type="hidden" name="id" value={id} />
          <button
            type="submit"
            disabled={deletePending || isSelf}
            className="rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/60 dark:text-red-400"
          >
            Eliminar (lógico)
          </button>
        </form>
      </div>
      {isSelf ? (
        <p className="text-xs text-zinc-500">No puedes desactivarte ni eliminarte a ti mismo.</p>
      ) : null}
      {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
    </div>
  );
}
