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
    <section className={`surface-card flex flex-col gap-4 p-4 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          {Icon ? <Icon className="size-5 text-primary-600 dark:text-primary-300" aria-hidden /> : null}
          <div>
            <h2 className="text-base font-semibold text-foreground">{title}</h2>
            {description ? <p className="text-sm text-muted">{description}</p> : null}
          </div>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}
