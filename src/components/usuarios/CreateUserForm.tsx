"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { FormField, fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { createUserAction } from "@/modules/usuarios/actions/create-user";
import type { RoleOption } from "@/modules/rbac/repositories/role-repository";
import type { ActionResult } from "@/types";

export function CreateUserForm({ roles }: { roles: RoleOption[] }) {
  const [state, formAction] = useActionState<ActionResult | undefined, FormData>(createUserAction, undefined);
  const fe = state && !state.ok ? state.error.fieldErrors : undefined;
  const generalError = state && !state.ok && !fe ? state.error.message : undefined;

  return (
    <form action={formAction} className="flex max-w-md flex-col gap-4" noValidate>
      <FormField label="Usuario" name="username" error={fe?.username?.[0]}>
        <input id="username" name="username" type="text" required className={fieldControlClass} />
      </FormField>
      <FormField label="Nombre" name="name" error={fe?.name?.[0]}>
        <input id="name" name="name" type="text" required className={fieldControlClass} />
      </FormField>
      <FormField label="Correo (opcional)" name="email" error={fe?.email?.[0]}>
        <input id="email" name="email" type="email" className={fieldControlClass} />
      </FormField>
      <FormField label="Rol" name="roleCode" error={fe?.roleCode?.[0]}>
        <select id="roleCode" name="roleCode" required defaultValue="" className={fieldControlClass}>
          <option value="" disabled>Selecciona un rol</option>
          {roles.map((role) => (
            <option key={role.id} value={role.code ?? ""}>{role.name}</option>
          ))}
        </select>
      </FormField>
      <FormField label="Contraseña (mín. 12)" name="password" error={fe?.password?.[0]}>
        <input id="password" name="password" type="password" required className={fieldControlClass} />
      </FormField>
      {generalError ? <Alert variant="error">{generalError}</Alert> : null}
      <SubmitButton pendingText="Creando…" className="self-start">Crear usuario</SubmitButton>
    </form>
  );
}
