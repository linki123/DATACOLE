import { cn } from "@/lib/utils";

type AppHeaderProps = {
  className?: string;
};

/** Cabecera del área interna del sistema. Presentacional (sin lógica de negocio). */
export function AppHeader({ className }: AppHeaderProps) {
  return (
    <header
      className={cn(
        "sticky top-0 z-10 border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80",
        className,
      )}
    >
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center px-4 sm:px-6 lg:px-8">
        <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Sistema de Gestión y Recuperación de Colegios
        </span>
      </div>
    </header>
  );
}
