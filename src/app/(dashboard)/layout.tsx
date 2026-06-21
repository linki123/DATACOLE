import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";

/**
 * Layout del área interna (grupo de rutas `(dashboard)`). Aplica el shell base.
 * El layout raíz (`src/app/layout.tsx`) conserva únicamente html/body/fuentes.
 */
export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
