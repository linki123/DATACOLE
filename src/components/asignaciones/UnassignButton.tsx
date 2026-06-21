"use client";

import { useActionState } from "react";
import { unassignColegioAction } from "@/modules/asignaciones/actions/unassign-colegio";
import type { ActionResult } from "@/types";

export function UnassignButton({
  asignacionId,
  asesorProfileId,
}: {
  asignacionId: string;
  asesorProfileId: string;
}) {
  const [state, formAction, isPending] = useActionState<ActionResult | undefined, FormData>(
    unassignColegioAction,
    undefined,
  );
  const error = state && !state.ok ? state.error.message : undefined;

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <form action={formAction}>
        <input type="hidden" name="asignacionId" value={asignacionId} />
        <input type="hidden" name="asesorProfileId" value={asesorProfileId} />
        <button
          type="submit"
          disabled={isPending}
          className="rounded-md border border-red-300 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/60 dark:text-red-400"
        >
          Desasignar
        </button>
      </form>
      {error ? <span className="text-xs text-red-600">{error}</span> : null}
    </span>
  );
}
