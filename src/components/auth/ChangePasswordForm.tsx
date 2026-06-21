"use client";

import { useActionState } from "react";
import { changePasswordAction } from "@/modules/usuarios/actions/change-password";
import type { ActionResult } from "@/types";

const inputClass =
  "rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

export function ChangePasswordForm() {
  const [state, formAction, isPending] = useActionState<ActionResult | undefined, FormData>(
    changePasswordAction,
    undefined,
  );
  const fieldErrors = state && !state.ok ? state.error.fieldErrors : undefined;
  const generalError = state && !state.ok && !fieldErrors ? state.error.message : undefined;
  const success = state?.ok === true;

  return (
    <form action={formAction} className="flex max-w-md flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1">
        <label htmlFor="currentPassword" className="text-sm font-medium">Contraseña actual</label>
        <input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required className={inputClass} />
        {fieldErrors?.currentPassword ? <p className="text-xs text-red-600">{fieldErrors.currentPassword[0]}</p> : null}
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="newPassword" className="text-sm font-medium">Nueva contraseña (mín. 12)</label>
        <input id="newPassword" name="newPassword" type="password" autoComplete="new-password" required className={inputClass} />
        {fieldErrors?.newPassword ? <p className="text-xs text-red-600">{fieldErrors.newPassword[0]}</p> : null}
      </div>
      {generalError ? <p role="alert" className="text-sm text-red-600">{generalError}</p> : null}
      {success ? <p className="text-sm text-green-600">Contraseña actualizada.</p> : null}
      <button
        type="submit"
        disabled={isPending}
        className="self-start rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
      >
        {isPending ? "Actualizando…" : "Cambiar contraseña"}
      </button>
    </form>
  );
}
