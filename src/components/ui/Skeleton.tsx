import { cn } from "@/lib/utils";

/** Placeholder de carga con brillo sutil (respeta prefers-reduced-motion vía globals.css). */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative block overflow-hidden rounded-md bg-surface-muted",
        "before:absolute before:inset-0 before:-translate-x-full before:bg-gradient-to-r before:from-transparent before:via-white/40 before:to-transparent before:content-[''] motion-safe:before:animate-[datacole-shimmer_1.4s_infinite] dark:before:via-white/5",
        className,
      )}
    />
  );
}

/** Bloque de filas de tabla en carga. */
export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-2" role="status" aria-label="Cargando">
      <Skeleton className="h-9 w-full" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  );
}
