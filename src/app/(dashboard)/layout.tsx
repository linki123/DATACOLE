import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { getSessionUser } from "@/lib/session";

/**
 * Layout del área interna (grupo de rutas `(dashboard)`). Aplica el shell base.
 * Guard de servidor: si no hay sesión válida, redirige al login (autorización
 * real, más allá de la comprobación optimista del proxy).
 */
export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  return <AppShell userName={user.name}>{children}</AppShell>;
}
