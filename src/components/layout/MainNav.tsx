"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type NavItem = { href: string; label: string };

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
      "text-sm",
      isActive(href)
        ? "font-medium text-zinc-900 dark:text-zinc-100"
        : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100",
    );

  return (
    <nav aria-label="Navegación principal" className="flex flex-1 items-center gap-4">
      <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Colegios</span>

      {/* Escritorio */}
      <div className="hidden items-center gap-4 sm:flex">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(item.href) ? "page" : undefined}
            className={linkClass(item.href)}
          >
            {item.label}
          </Link>
        ))}
      </div>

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
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                onClick={() => setOpen(false)}
                className={cn("rounded px-2 py-1", linkClass(item.href))}
              >
                {item.label}
              </Link>
            ))}
          </div>
        ) : null}
      </div>
    </nav>
  );
}
