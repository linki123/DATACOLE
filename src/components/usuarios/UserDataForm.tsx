"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { FormField, fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { updateUserAction } from "@/modules/usuarios/actions/update-user";
import type { ActionResult } from "@/types";

type Props = { id: string; name: string; email: string | null };

export function UserDataForm({ id, name, email }: Props) {
  const [state, formAction] = useActionState<ActionResult | undefined, FormData>(updateUserAction, undefined);
  const fe = state && !state.ok ? state.error.fieldErrors : undefined;
  const generalError = state && !state.ok && !fe ? state.error.message : undefined;
  const success = state?.ok === true;

  return (
    <form action={formAction} className="flex max-w-md flex-col gap-4" noValidate>
      <input type="hidden" name="id" value={id} />
      <FormField label="Nombre" name="name" error={fe?.name?.[0]}>
        <input id="name" name="name" type="text" required defaultValue={name} className={fieldControlClass} />
      </FormField>
      <FormField label="Correo (opcional)" name="email" error={fe?.email?.[0]}>
        <input id="email" name="email" type="email" defaultValue={email ?? ""} className={fieldControlClass} />
      </FormField>
      {generalError ? <Alert variant="error">{generalError}</Alert> : null}
      {success ? <Alert variant="success">Datos actualizados.</Alert> : null}
      <SubmitButton pendingText="Guardando…" className="self-start">Guardar</SubmitButton>
    </form>
  );
}
