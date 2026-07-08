"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS: { href: string; label: string }[] = [
  { href: "/configuracion/diagnostico", label: "Diagnóstico" },
  { href: "/configuracion/recuperacion", label: "Ruta de Inducciones" },
  { href: "/configuracion/colegios", label: "Estados de colegio" },
  { href: "/configuracion/crm", label: "CRM" },
  { href: "/configuracion/alertas", label: "Alertas" },
  { href: "/configuracion/asesores", label: "Asesores" },
  { href: "/configuracion/metas", label: "Metas" },
  { href: "/configuracion/cumplimiento", label: "Cumplimiento diario" },
  { href: "/configuracion/roles", label: "Roles y permisos" },
];

/** Navegación por pestañas entre las secciones de Configuración (resalta la activa). */
export function ConfigTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Secciones de configuración" className="flex flex-wrap gap-1 border-b border-zinc-200 dark:border-zinc-800">
      {TABS.map((t) => {
        const activo = pathname === t.href || pathname.startsWith(`${t.href}/`);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={activo ? "page" : undefined}
            className={cn(
              "-mb-px rounded-t-md border-b-2 px-3 py-2 text-sm transition-colors",
              activo
                ? "border-sky-600 font-medium text-sky-700 dark:border-sky-400 dark:text-sky-300"
                : "border-transparent text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
