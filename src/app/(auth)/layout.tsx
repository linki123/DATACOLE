import type { ReactNode } from "react";

/**
 * Layout del grupo de autenticación. Centrado, **sin** el shell del dashboard.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-brand-800 px-4">
      {/* Acentos de marca sutiles (no recargados). */}
      <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 size-80 rounded-full bg-primary-500/20 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-24 -right-24 size-80 rounded-full bg-accent-500/10 blur-3xl" />
      <div className="relative w-full max-w-sm">{children}</div>
    </div>
  );
}
