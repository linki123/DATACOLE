"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { FormField, fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { assignRoleAction } from "@/modules/usuarios/actions/assign-role";
import type { RoleOption } from "@/modules/rbac/repositories/role-repository";
import type { ActionResult } from "@/types";

type Props = { id: string; currentRoleCode: string | null; roles: RoleOption[] };

export function RoleAssignForm({ id, currentRoleCode, roles }: Props) {
  const [state, formAction] = useActionState<ActionResult | undefined, FormData>(assignRoleAction, undefined);
  const generalError = state && !state.ok ? state.error.message : undefined;
  const success = state?.ok === true;

  return (
    <form action={formAction} className="flex max-w-md flex-col gap-3" noValidate>
      <input type="hidden" name="id" value={id} />
      <FormField label="Rol" name="roleCode">
        <select id="roleCode" name="roleCode" defaultValue={currentRoleCode ?? ""} className={fieldControlClass}>
          {roles.map((role) => (
            <option key={role.id} value={role.code ?? ""}>{role.name}</option>
          ))}
        </select>
      </FormField>
      {generalError ? <Alert variant="error">{generalError}</Alert> : null}
      {success ? <Alert variant="success">Rol actualizado.</Alert> : null}
      <SubmitButton pendingText="Asignando…" className="self-start">Asignar rol</SubmitButton>
    </form>
  );
}
