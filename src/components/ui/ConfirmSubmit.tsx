"use client";

import { useActionState, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { cn } from "@/lib/utils";
import type { ActionResult } from "@/types";

type Variant = "default" | "danger";

type Props = {
  action: (prev: ActionResult | undefined, formData: FormData) => Promise<ActionResult>;
  label: string;
  hidden?: Record<string, string>;
  /** Si se define, exige confirmación en dos pasos antes de ejecutar. */
  confirm?: { question: string; confirmLabel: string };
  variant?: Variant;
  disabled?: boolean;
  successMessage?: string;
};

const triggerClass: Record<Variant, string> = {
  default:
    "rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800",
  danger:
    "rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/60 dark:text-red-400",
};

function Hidden({ hidden }: { hidden?: Record<string, string> }) {
  if (!hidden) return null;
  return (
    <>
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
    </>
  );
}

/**
 * Acción con confirmación accesible en dos pasos (sin modal ni dependencias):
 * la primera interacción pide confirmación y la segunda ejecuta; siempre hay
 * opción de cancelar. Si `confirm` no se define, ejecuta en un solo paso.
 * Deshabilita el envío mientras está en curso (evita duplicados).
 */
export function ConfirmSubmit({
  action,
  label,
  hidden,
  confirm,
  variant = "default",
  disabled,
  successMessage,
}: Props) {
  const [state, formAction] = useActionState<ActionResult | undefined, FormData>(action, undefined);
  const [confirming, setConfirming] = useState(false);
  const error = state && !state.ok ? state.error.message : undefined;
  const ok = state?.ok === true;

  const feedback = (
    <>
      {error ? <Alert variant="error">{error}</Alert> : null}
      {ok && successMessage ? <Alert variant="success">{successMessage}</Alert> : null}
    </>
  );

  if (confirm && confirming) {
    return (
      <span className="inline-flex flex-col gap-1">
        <form action={formAction} className="inline-flex items-center gap-2">
          <Hidden hidden={hidden} />
          <span className="text-xs text-zinc-600 dark:text-zinc-400">{confirm.question}</span>
          <SubmitButton variant={variant} pendingText="Procesando…">
            {confirm.confirmLabel}
          </SubmitButton>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="text-xs text-zinc-500 underline hover:text-zinc-700 dark:hover:text-zinc-300"
          >
            Cancelar
          </button>
        </form>
        {feedback}
      </span>
    );
  }

  if (!confirm) {
    return (
      <span className="inline-flex flex-col gap-1">
        <form action={formAction}>
          <Hidden hidden={hidden} />
          <SubmitButton variant={variant} disabled={disabled}>
            {label}
          </SubmitButton>
        </form>
        {feedback}
      </span>
    );
  }

  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setConfirming(true)}
        className={cn(triggerClass[variant])}
      >
        {label}
      </button>
      {feedback}
    </span>
  );
}
