import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { Tono } from "@/lib/progress";
import { TONO_SOFT } from "@/lib/ui/tono";

/** Tarjeta de estadística (KPI) con icono y acento semántico opcional. */
export function StatCard({
  label,
  value,
  icon: Icon,
  tono = "azul",
  hint,
  href,
}: {
  label: string;
  value: React.ReactNode;
  icon?: LucideIcon;
  tono?: Tono;
  hint?: string;
  href?: string;
}) {
  const body = (
    <div className="flex items-start gap-3 rounded-lg border border-zinc-200 p-4 transition-colors dark:border-zinc-800">
      {Icon ? (
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-md ${TONO_SOFT[tono]}`}>
          <Icon className="size-5" aria-hidden />
        </span>
      ) : null}
      <div className="min-w-0">
        <p className="truncate text-xs uppercase tracking-wide text-zinc-500">{label}</p>
        <p className="mt-0.5 text-2xl font-semibold tabular-nums">{value}</p>
        {hint ? <p className="text-xs text-zinc-500">{hint}</p> : null}
      </div>
    </div>
  );
  if (href) {
    return (
      <Link href={href} className="block rounded-lg outline-none hover:border-zinc-300 focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:border-zinc-700">
        {body}
      </Link>
    );
  }
  return body;
}
