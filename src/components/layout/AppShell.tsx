import type { ReactNode } from "react";
import { AppChrome } from "@/components/layout/AppChrome";
import { buildNavGroups } from "@/components/layout/nav-items";
import { hasPermission, type CurrentUser } from "@/lib/rbac";
import { contarNoLeidas } from "@/modules/alertas/services/alerta-service";

type AppShellProps = {
  children: ReactNode;
  user: CurrentUser;
};

/**
 * Estructura visual base del área interna: barra lateral DATACOLE (colapsable en
 * escritorio, drawer en móvil) + contenido. Los grupos de navegación se calculan en
 * el servidor según permisos y se pasan al chrome (cliente) solo como datos
 * serializables (iconKey, no componentes). Las páginas públicas no la heredan.
 */
export async function AppShell({ children, user }: AppShellProps) {
  const noLeidas = hasPermission(user, "notificaciones.ver") ? await contarNoLeidas() : 0;
  const groups = buildNavGroups(user, noLeidas);
  return (
    <AppChrome groups={groups} user={{ name: user.name, roleName: user.role.name }}>
      {children}
    </AppChrome>
  );
}
