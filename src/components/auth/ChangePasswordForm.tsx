"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { FormField, fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { changePasswordAction } from "@/modules/usuarios/actions/change-password";
import type { ActionResult } from "@/types";

export function ChangePasswordForm() {
  const [state, formAction] = useActionState<ActionResult | undefined, FormData>(changePasswordAction, undefined);
  const fe = state && !state.ok ? state.error.fieldErrors : undefined;
  const generalError = state && !state.ok && !fe ? state.error.message : undefined;
  const success = state?.ok === true;

  return (
    <form action={formAction} className="flex max-w-md flex-col gap-4" noValidate>
      <FormField label="Contraseña actual" name="currentPassword" error={fe?.currentPassword?.[0]}>
        <input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required className={fieldControlClass} />
      </FormField>
      <FormField label="Nueva contraseña (mín. 12)" name="newPassword" error={fe?.newPassword?.[0]}>
        <input id="newPassword" name="newPassword" type="password" autoComplete="new-password" required className={fieldControlClass} />
      </FormField>
      {generalError ? <Alert variant="error">{generalError}</Alert> : null}
      {success ? <Alert variant="success">Contraseña actualizada.</Alert> : null}
      <SubmitButton pendingText="Actualizando…" className="self-start">Cambiar contraseña</SubmitButton>
    </form>
  );
}
