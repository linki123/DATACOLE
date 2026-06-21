"use client";

import { useActionState } from "react";
import { assignRoleAction } from "@/modules/usuarios/actions/assign-role";
import type { RoleOption } from "@/modules/rbac/repositories/role-repository";
import type { ActionResult } from "@/types";

const inputClass =
  "rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

type Props = { id: string; currentRoleCode: string | null; roles: RoleOption[] };

export function RoleAssignForm({ id, currentRoleCode, roles }: Props) {
  const [state, formAction, isPending] = useActionState<ActionResult | undefined, FormData>(
    assignRoleAction,
    undefined,
  );
  const generalError = state && !state.ok ? state.error.message : undefined;
  const success = state?.ok === true;

  return (
    <form action={formAction} className="flex max-w-md flex-col gap-3" noValidate>
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-col gap-1">
        <label htmlFor="roleCode" className="text-sm font-medium">Rol</label>
        <select
          id="roleCode"
          name="roleCode"
          defaultValue={currentRoleCode ?? ""}
          className={inputClass}
        >
          {roles.map((role) => (
            <option key={role.id} value={role.code ?? ""}>{role.name}</option>
          ))}
        </select>
      </div>
      {generalError ? <p role="alert" className="text-sm text-red-600">{generalError}</p> : null}
      {success ? <p className="text-sm text-green-600">Rol actualizado.</p> : null}
      <button
        type="submit"
        disabled={isPending}
        className="self-start rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
      >
        {isPending ? "Asignando…" : "Asignar rol"}
      </button>
    </form>
  );
}
