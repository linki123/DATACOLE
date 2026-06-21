"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { FormField, fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { loginAction } from "@/modules/usuarios/actions/login-action";
import type { ActionResult } from "@/types";

export function LoginForm() {
  const [state, formAction] = useActionState<ActionResult | undefined, FormData>(loginAction, undefined);
  const fe = state && !state.ok ? state.error.fieldErrors : undefined;
  const generalError = state && !state.ok && !fe ? state.error.message : undefined;

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <FormField label="Usuario" name="username" error={fe?.username?.[0]}>
        <input id="username" name="username" type="text" autoComplete="username" required className={fieldControlClass} />
      </FormField>
      <FormField label="Contraseña" name="password" error={fe?.password?.[0]}>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={fieldControlClass} />
      </FormField>
      {generalError ? <Alert variant="error">{generalError}</Alert> : null}
      <SubmitButton pendingText="Ingresando…">Iniciar sesión</SubmitButton>
    </form>
  );
}
