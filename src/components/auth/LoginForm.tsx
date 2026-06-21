"use client";

import { useActionState } from "react";
import { loginAction } from "@/modules/usuarios/actions/login-action";
import type { ActionResult } from "@/types";

export function LoginForm() {
  const [state, formAction, isPending] = useActionState<ActionResult | undefined, FormData>(
    loginAction,
    undefined,
  );

  const error = state && !state.ok ? state.error : undefined;
  const fieldErrors = error?.fieldErrors;

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1">
        <label htmlFor="username" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
          Usuario
        </label>
        <input
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          required
          aria-invalid={Boolean(fieldErrors?.username)}
          className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
        {fieldErrors?.username ? (
          <p className="text-xs text-red-600 dark:text-red-400">{fieldErrors.username[0]}</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="password" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
          Contraseña
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={Boolean(fieldErrors?.password)}
          className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
        {fieldErrors?.password ? (
          <p className="text-xs text-red-600 dark:text-red-400">{fieldErrors.password[0]}</p>
        ) : null}
      </div>

      {error && !fieldErrors ? (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error.message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
      >
        {isPending ? "Ingresando…" : "Iniciar sesión"}
      </button>
    </form>
  );
}
