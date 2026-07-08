"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Target,
  UserCog,
  Users,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/modules/usuarios/actions/logout-action";
import { ToastProvider } from "@/components/ui/Toast";
import type { NavGroup, NavIconKey } from "@/components/layout/nav-items";

const ICONS: Record<NavIconKey, LucideIcon> = {
  dashboard: LayoutDashboard,
  colegios: Building2,
  diagnostico: ClipboardCheck,
  historial: History,
  asesores: Users,
  recuperacion: ClipboardList,
  agenda: CalendarDays,
  reportes: FileText,
  metas: Target,
  uso: BarChart3,
  entregables: Video,
  alertas: Bell,
  usuarios: UserCog,
  configuracion: Settings,
  roles: ShieldCheck,
  auditoria: Activity,
  seguridad: ShieldCheck,
};

function Marca({ collapsed }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-500 text-base font-bold text-white shadow-sm">D</span>
      {!collapsed ? (
        <span className="flex flex-col leading-tight">
          <span className="text-sm font-semibold tracking-wide text-white">DATACOLE</span>
          <span className="text-[11px] text-brand-200">Gestión de colegios</span>
        </span>
      ) : null}
    </div>
  );
}

function SidebarNav({ groups, collapsed, onNavigate }: { groups: NavGroup[]; collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav aria-label="Navegación principal" className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
      {groups.map((group) => (
        <div key={group.title} className="flex flex-col gap-1">
          {!collapsed ? (
            <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-brand-300">{group.title}</p>
          ) : (
            <div className="mx-2 mb-1 h-px bg-white/10" aria-hidden />
          )}
          {group.items.map((item) => {
            const Icon = ICONS[item.iconKey];
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                  collapsed && "justify-center px-0",
                  active
                    ? "bg-primary-500/15 font-medium text-white"
                    : "text-brand-100 hover:bg-white/10 hover:text-white",
                )}
              >
                {active ? <span className="absolute left-0 top-1/2 h-5 -translate-y-1/2 rounded-r bg-primary-400" style={{ width: 3 }} aria-hidden /> : null}
                <Icon className="size-[18px] shrink-0" aria-hidden />
                {!collapsed ? <span className="truncate">{item.label}</span> : null}
                {!collapsed && item.badge ? (
                  <span className="ml-auto rounded-full bg-accent-500 px-1.5 py-0.5 text-[11px] font-semibold text-white">{item.badge}</span>
                ) : null}
                {collapsed && item.badge ? <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-accent-500" aria-hidden /> : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function UserBox({ name, roleName, collapsed }: { name: string; roleName: string; collapsed: boolean }) {
  return (
    <div className="border-t border-white/10 p-3">
      <div className={cn("flex items-center gap-3", collapsed && "justify-center")}>
        <Link
          href="/perfil/seguridad"
          title="Mi perfil y seguridad"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white focus-ring"
        >
          {name.charAt(0).toUpperCase()}
        </Link>
        {!collapsed ? (
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{name}</p>
            <p className="truncate text-xs text-brand-300">{roleName}</p>
          </div>
        ) : null}
        {!collapsed ? (
          <form action={logoutAction}>
            <button type="submit" title="Cerrar sesión" aria-label="Cerrar sesión" className="rounded-md p-1.5 text-brand-200 transition-colors hover:bg-white/10 hover:text-white focus-ring">
              <LogOut className="size-[18px]" aria-hidden />
            </button>
          </form>
        ) : null}
      </div>
    </div>
  );
}

export function AppChrome({ groups, user, children }: { groups: NavGroup[]; user: { name: string; roleName: string }; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebarInner = (collapsedValue: boolean, onNavigate?: () => void) => (
    <>
      <div className={cn("flex h-14 items-center px-4", collapsedValue && "justify-center px-0")}>
        <Marca collapsed={collapsedValue} />
      </div>
      <SidebarNav groups={groups} collapsed={collapsedValue} onNavigate={onNavigate} />
      <UserBox name={user.name} roleName={user.roleName} collapsed={collapsedValue} />
    </>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Sidebar escritorio (colapsable) */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col bg-brand-800 transition-[width] duration-200 lg:flex",
          collapsed ? "w-16" : "w-64",
        )}
      >
        {sidebarInner(collapsed)}
      </aside>

      {/* Drawer móvil */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menú de navegación">
          <div className="absolute inset-0 bg-brand-900/60" onClick={() => setMobileOpen(false)} aria-hidden />
          <div className="animate-slide-in absolute left-0 top-0 flex h-full w-72 flex-col bg-brand-800 shadow-pop">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Cerrar menú"
              className="absolute right-2 top-2 rounded-md p-2 text-brand-200 hover:bg-white/10 hover:text-white focus-ring"
            >
              <X className="size-5" aria-hidden />
            </button>
            {sidebarInner(false, () => setMobileOpen(false))}
          </div>
        </div>
      ) : null}

      {/* Columna principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-app-border bg-surface/90 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menú"
            className="rounded-md p-2 text-muted hover:bg-surface-muted lg:hidden focus-ring"
          >
            <Menu className="size-5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Expandir menú" : "Contraer menú"}
            aria-pressed={collapsed}
            className="hidden rounded-md p-2 text-muted hover:bg-surface-muted lg:inline-flex focus-ring"
          >
            {collapsed ? <PanelLeftOpen className="size-5" aria-hidden /> : <PanelLeftClose className="size-5" aria-hidden />}
          </button>
          <span className="font-semibold tracking-wide text-brand-700 lg:hidden dark:text-brand-200">DATACOLE</span>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm text-muted sm:inline">{user.name}</span>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <ToastProvider>{children}</ToastProvider>
        </main>
      </div>
    </div>
  );
}
