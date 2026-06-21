import Link from "next/link";
import { logoutAction } from "@/modules/usuarios/actions/logout-action";
import { hasPermission, type CurrentUser } from "@/lib/rbac";
import { cn } from "@/lib/utils";

type AppHeaderProps = {
  className?: string;
  user: CurrentUser;
};

const linkClass = "text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100";

/** Cabecera del área interna: navegación según permisos + cierre de sesión. */
export function AppHeader({ className, user }: AppHeaderProps) {
  return (
    <header
      className={cn(
        "sticky top-0 z-10 border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80",
        className,
      )}
    >
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <nav className="flex items-center gap-4">
          <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Colegios</span>
          <Link href="/dashboard" className={linkClass}>Panel</Link>
          {hasPermission(user, "colegios.ver") ? (
            <Link href="/colegios" className={linkClass}>Colegios</Link>
          ) : null}
          {hasPermission(user, "asesores.ver") ? (
            <Link href="/asesores" className={linkClass}>Asesores</Link>
          ) : null}
          {hasPermission(user, "usuarios.ver") ? (
            <Link href="/usuarios" className={linkClass}>Usuarios</Link>
          ) : null}
          <Link href="/perfil/seguridad" className={linkClass}>Mi seguridad</Link>
        </nav>
        <div className="flex items-center gap-3">
          <span className="text-sm text-zinc-600 dark:text-zinc-400">{user.name}</span>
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
