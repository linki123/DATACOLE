import Link from "next/link";
import { ArrowRight, type LucideIcon } from "lucide-react";
import type { Tono } from "@/lib/progress";
import { TONO_SOFT } from "@/lib/ui/tono";

/** Tarjeta de acceso/acción: icono semántico + título + descripción + enlace. */
export function ActionCard({
  href,
  title,
  description,
  icon: Icon,
  tono = "azul",
}: {
  href: string;
  title: string;
  description: string;
  icon: LucideIcon;
  tono?: Tono;
}) {
  return (
    <Link
      href={href}
      className="surface-card group flex items-start gap-3 p-4 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-pop focus-ring"
    >
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${TONO_SOFT[tono]}`}>
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="flex items-center gap-1 text-sm font-semibold text-foreground">
          {title}
          <ArrowRight className="size-4 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" aria-hidden />
        </h3>
        <p className="mt-0.5 text-sm text-muted">{description}</p>
      </div>
    </Link>
  );
}
