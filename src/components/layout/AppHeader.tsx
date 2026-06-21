import { logoutAction } from "@/modules/usuarios/actions/logout-action";
import { cn } from "@/lib/utils";

type AppHeaderProps = {
  className?: string;
  userName?: string;
};

/** Cabecera del área interna. Presentacional + cierre de sesión (Server Action). */
export function AppHeader({ className, userName }: AppHeaderProps) {
  return (
    <header
      className={cn(
        "sticky top-0 z-10 border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80",
        className,
      )}
    >
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Sistema de Gestión y Recuperación de Colegios
        </span>
        <div className="flex items-center gap-3">
          {userName ? (
            <span className="text-sm text-zinc-600 dark:text-zinc-400">{userName}</span>
          ) : null}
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
