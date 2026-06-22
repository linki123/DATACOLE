"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Building2,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Ticket,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

/** Clave de icono SERIALIZABLE: los componentes de icono no cruzan Server → Client. */
export type NavIconKey =
  | "dashboard"
  | "colegios"
  | "asesores"
  | "recuperacion"
  | "tickets"
  | "reportes"
  | "alertas"
  | "usuarios"
  | "configuracion"
  | "roles"
  | "seguridad";

export type NavItem = { href: string; label: string; iconKey?: NavIconKey };

// El mapa de iconos vive en el Client Component; el servidor solo envía la clave.
const iconMap = {
  dashboard: LayoutDashboard,
  colegios: Building2,
  asesores: Users,
  recuperacion: ClipboardList,
  tickets: Ticket,
  reportes: FileText,
  alertas: Bell,
  usuarios: UserCog,
  configuracion: Settings,
  roles: ShieldCheck,
  seguridad: ShieldCheck,
} satisfies Record<NavIconKey, LucideIcon>;

/**
 * Navegación interna responsive y accesible: en escritorio los enlaces se ven
 * en línea; en móvil se colapsan en un menú. Marca la sección activa con
 * `aria-current`.
 */
export function MainNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const linkClass = (href: string) =>
    cn(
      "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm transition-colors",
      isActive(href)
        ? "bg-sky-50 font-medium text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
        : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100",
    );

  const renderLink = (item: NavItem, onClick?: () => void) => {
    const Icon = item.iconKey ? iconMap[item.iconKey] : null;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={isActive(item.href) ? "page" : undefined}
        onClick={onClick}
        className={linkClass(item.href)}
      >
        {Icon ? <Icon className="size-4" aria-hidden="true" /> : null}
        {item.label}
      </Link>
    );
  };

  return (
    <nav aria-label="Navegación principal" className="flex flex-1 items-center gap-2">
      <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Colegios</span>

      {/* Escritorio */}
      <div className="hidden items-center gap-1 sm:flex">{items.map((item) => renderLink(item))}</div>

      {/* Móvil */}
      <div className="relative sm:hidden">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="main-nav-mobile"
          onClick={() => setOpen((v) => !v)}
          className="rounded-md border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-700"
        >
          Menú
        </button>
        {open ? (
          <div
            id="main-nav-mobile"
            className="absolute left-0 top-9 z-20 flex w-44 flex-col gap-1 rounded-md border border-zinc-200 bg-white p-2 shadow-md dark:border-zinc-800 dark:bg-zinc-900"
          >
            {items.map((item) => renderLink(item, () => setOpen(false)))}
          </div>
        ) : null}
      </div>
    </nav>
  );
}
