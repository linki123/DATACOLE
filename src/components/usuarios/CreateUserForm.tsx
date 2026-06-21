"use client";

import { useActionState } from "react";
import { createUserAction } from "@/modules/usuarios/actions/create-user";
import type { RoleOption } from "@/modules/rbac/repositories/role-repository";
import type { ActionResult } from "@/types";

const inputClass =
  "rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

export function CreateUserForm({ roles }: { roles: RoleOption[] }) {
  const [state, formAction, isPending] = useActionState<ActionResult | undefined, FormData>(
    createUserAction,
    undefined,
  );
  const fieldErrors = state && !state.ok ? state.error.fieldErrors : undefined;
  const generalError = state && !state.ok && !fieldErrors ? state.error.message : undefined;

  return (
    <form action={formAction} className="flex max-w-md flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1">
        <label htmlFor="username" className="text-sm font-medium">Usuario</label>
        <input id="username" name="username" type="text" required className={inputClass} />
        {fieldErrors?.username ? <p className="text-xs text-red-600">{fieldErrors.username[0]}</p> : null}
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="name" className="text-sm font-medium">Nombre</label>
        <input id="name" name="name" type="text" required className={inputClass} />
        {fieldErrors?.name ? <p className="text-xs text-red-600">{fieldErrors.name[0]}</p> : null}
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="email" className="text-sm font-medium">Correo (opcional)</label>
        <input id="email" name="email" type="email" className={inputClass} />
        {fieldErrors?.email ? <p className="text-xs text-red-600">{fieldErrors.email[0]}</p> : null}
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="roleCode" className="text-sm font-medium">Rol</label>
        <select id="roleCode" name="roleCode" required defaultValue="" className={inputClass}>
          <option value="" disabled>Selecciona un rol</option>
          {roles.map((role) => (
            <option key={role.id} value={role.code ?? ""}>{role.name}</option>
          ))}
        </select>
        {fieldErrors?.roleCode ? <p className="text-xs text-red-600">{fieldErrors.roleCode[0]}</p> : null}
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="password" className="text-sm font-medium">Contraseña (mín. 12)</label>
        <input id="password" name="password" type="password" required className={inputClass} />
        {fieldErrors?.password ? <p className="text-xs text-red-600">{fieldErrors.password[0]}</p> : null}
      </div>

      {generalError ? <p role="alert" className="text-sm text-red-600">{generalError}</p> : null}

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
      >
        {isPending ? "Creando…" : "Crear usuario"}
      </button>
    </form>
  );
}
