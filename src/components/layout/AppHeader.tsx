import { MainNav, type NavItem } from "@/components/layout/MainNav";
import { logoutAction } from "@/modules/usuarios/actions/logout-action";
import { hasPermission, type CurrentUser } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import { contarNoLeidas } from "@/modules/alertas/services/alerta-service";

type AppHeaderProps = {
  className?: string;
  user: CurrentUser;
};

/** Cabecera del área interna: navegación responsive según permisos + sesión. */
export async function AppHeader({ className, user }: AppHeaderProps) {
  // Contador de no leídas (dinámico, dependiente de `now()`; no se cachea).
  const noLeidas = hasPermission(user, "notificaciones.ver") ? await contarNoLeidas() : 0;
  const items: NavItem[] = [
    { href: "/dashboard", label: "Panel" },
    ...(hasPermission(user, "colegios.ver") ? [{ href: "/colegios", label: "Colegios" }] : []),
    ...(hasPermission(user, "asesores.ver") ? [{ href: "/asesores", label: "Asesores" }] : []),
    ...(hasPermission(user, "tickets.ver") ? [{ href: "/tickets", label: "Tickets" }] : []),
    ...(hasPermission(user, "notificaciones.ver") ? [{ href: "/alertas", label: noLeidas > 0 ? `Alertas (${noLeidas})` : "Alertas" }] : []),
    ...(hasPermission(user, "usuarios.ver") ? [{ href: "/usuarios", label: "Usuarios" }] : []),
    ...(hasPermission(user, "configuracion.gestionar") ? [{ href: "/configuracion/diagnostico", label: "Configuración" }] : []),
    { href: "/perfil/seguridad", label: "Mi seguridad" },
  ];

  return (
    <header
      className={cn(
        "sticky top-0 z-10 border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80",
        className,
      )}
    >
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <MainNav items={items} />
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-zinc-600 sm:inline dark:text-zinc-400">{user.name}</span>
          <form action={logoutAction}>
            <button
              type="submit"
              className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cerrar sesión
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
