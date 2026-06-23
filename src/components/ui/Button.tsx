import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost" | "accent";
export type ButtonSize = "sm" | "md";

const BASE =
  "inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-1 disabled:opacity-60 disabled:pointer-events-none";

const VARIANTES: Record<ButtonVariant, string> = {
  primary: "bg-primary-600 text-white shadow-sm hover:bg-primary-700",
  secondary: "border border-app-border bg-surface text-foreground hover:bg-surface-muted",
  danger: "bg-red-600 text-white shadow-sm hover:bg-red-700",
  ghost: "text-foreground hover:bg-surface-muted",
  accent: "bg-accent-500 text-white shadow-sm hover:bg-accent-600",
};

const TAMANOS: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-sm",
  md: "px-4 py-2 text-sm",
};

/** Clases del botón reutilizables (para enlaces `<Link>` que deben verse como botón). */
export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string): string {
  return cn(BASE, VARIANTES[variant], TAMANOS[size], className);
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize };

/** Botón consistente con la paleta semántica del sistema. */
export function Button({ variant = "primary", size = "md", className, type = "button", ...props }: Props) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />;
}
