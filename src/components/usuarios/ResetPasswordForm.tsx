"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { FormField, fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { resetPasswordAction } from "@/modules/usuarios/actions/reset-password";
import type { ActionResult } from "@/types";

export function ResetPasswordForm({ id }: { id: string }) {
  const [state, formAction] = useActionState<ActionResult | undefined, FormData>(resetPasswordAction, undefined);
  const fe = state && !state.ok ? state.error.fieldErrors : undefined;
  const generalError = state && !state.ok && !fe ? state.error.message : undefined;
  const success = state?.ok === true;

  return (
    <form action={formAction} className="flex max-w-md flex-col gap-3" noValidate>
      <input type="hidden" name="id" value={id} />
      <FormField label="Nueva contraseña (mín. 12)" name="password" error={fe?.password?.[0]}>
        <input id="password" name="password" type="password" autoComplete="new-password" required className={fieldControlClass} />
      </FormField>
      {generalError ? <Alert variant="error">{generalError}</Alert> : null}
      {success ? <Alert variant="success">Contraseña restablecida.</Alert> : null}
      <SubmitButton pendingText="Restableciendo…" className="self-start">Restablecer contraseña</SubmitButton>
    </form>
  );
}
