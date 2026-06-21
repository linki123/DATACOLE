import type { ReactNode } from "react";
import { AppHeader } from "@/components/layout/AppHeader";

type AppShellProps = {
  children: ReactNode;
  userName?: string;
};

/**
 * Estructura visual base del área interna (cabecera + contenedor principal
 * responsive). Se aplica desde el layout del grupo `(dashboard)`; las páginas
 * públicas y de autenticación no la heredan.
 */
export function AppShell({ children, userName }: AppShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 dark:bg-zinc-950">
      <AppHeader userName={userName} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
