import type { LucideIcon } from "lucide-react";

/** Tarjeta de sección con encabezado (icono + título + descripción) y acciones. */
export function SectionCard({
  title,
  description,
  icon: Icon,
  actions,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`flex flex-col gap-4 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          {Icon ? <Icon className="size-5 text-zinc-500" aria-hidden /> : null}
          <div>
            <h2 className="text-base font-semibold">{title}</h2>
            {description ? <p className="text-sm text-zinc-500">{description}</p> : null}
          </div>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}
