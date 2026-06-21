"use client";

import { useActionState } from "react";
import { updateUserAction } from "@/modules/usuarios/actions/update-user";
import type { ActionResult } from "@/types";

const inputClass =
  "rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

type Props = { id: string; name: string; email: string | null };

export function UserDataForm({ id, name, email }: Props) {
  const [state, formAction, isPending] = useActionState<ActionResult | undefined, FormData>(
    updateUserAction,
    undefined,
  );
  const fieldErrors = state && !state.ok ? state.error.fieldErrors : undefined;
  const generalError = state && !state.ok && !fieldErrors ? state.error.message : undefined;
  const success = state?.ok === true;

  return (
    <form action={formAction} className="flex max-w-md flex-col gap-4" noValidate>
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-col gap-1">
        <label htmlFor="name" className="text-sm font-medium">Nombre</label>
        <input id="name" name="name" type="text" required defaultValue={name} className={inputClass} />
        {fieldErrors?.name ? <p className="text-xs text-red-600">{fieldErrors.name[0]}</p> : null}
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="email" className="text-sm font-medium">Correo (opcional)</label>
        <input id="email" name="email" type="email" defaultValue={email ?? ""} className={inputClass} />
        {fieldErrors?.email ? <p className="text-xs text-red-600">{fieldErrors.email[0]}</p> : null}
      </div>
      {generalError ? <p role="alert" className="text-sm text-red-600">{generalError}</p> : null}
      {success ? <p className="text-sm text-green-600">Datos actualizados.</p> : null}
      <button
        type="submit"
        disabled={isPending}
        className="self-start rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
      >
        {isPending ? "Guardando…" : "Guardar"}
      </button>
    </form>
  );
}
