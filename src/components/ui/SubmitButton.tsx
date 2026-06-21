"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/utils";

type Variant = "primary" | "default" | "danger";

const CLASS: Record<Variant, string> = {
  primary:
    "rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300",
  default:
    "rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800",
  danger:
    "rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/60 dark:text-red-400",
};

/**
 * Botón de envío que se deshabilita mientras el formulario está en curso
 * (vía `useFormStatus`), previniendo envíos duplicados.
 */
export function SubmitButton({
  children,
  pendingText,
  variant = "primary",
  disabled,
  className,
}: {
  children: ReactNode;
  pendingText?: string;
  variant?: Variant;
  disabled?: boolean;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      aria-busy={pending}
      className={cn(CLASS[variant], className)}
    >
      {pending ? (pendingText ?? "Procesando…") : children}
    </button>
  );
}
