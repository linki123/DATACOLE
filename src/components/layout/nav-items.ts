import { hasPermission, type CurrentUser } from "@/lib/rbac";

/** Clave de icono SERIALIZABLE (los componentes Lucide no cruzan Server → Client). */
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
  | "auditoria"
  | "seguridad";

export type NavLink = { href: string; label: string; iconKey: NavIconKey; badge?: number };
export type NavGroup = { title: string; items: NavLink[] };

/**
 * Construye los grupos de navegación según los PERMISOS del usuario (resueltos en
 * servidor). Devuelve solo datos serializables. Un grupo sin elementos visibles se
 * omite. La autorización real sigue verificándose en cada Server Action / página.
 */
export function buildNavGroups(user: CurrentUser, noLeidas: number): NavGroup[] {
  const groups: NavGroup[] = [
    {
      title: "Operación",
      items: [
        { href: "/dashboard", label: "Dashboard", iconKey: "dashboard" },
        ...(hasPermission(user, "colegios.ver") ? [link("/colegios", "Colegios", "colegios")] : []),
        ...(hasPermission(user, "asesores.ver") ? [link("/asesores", "Asesores", "asesores")] : []),
        ...(hasPermission(user, "recuperacion.ver") ? [link("/recuperacion", "Recuperación", "recuperacion")] : []),
      ],
    },
    {
      title: "Soporte",
      items: [
        ...(hasPermission(user, "tickets.ver") ? [link("/tickets", "Tickets", "tickets")] : []),
        ...(hasPermission(user, "notificaciones.ver") ? [{ href: "/alertas", label: "Alertas", iconKey: "alertas" as const, badge: noLeidas > 0 ? noLeidas : undefined }] : []),
      ],
    },
    {
      title: "Análisis",
      items: [...(hasPermission(user, "reportes.exportar") ? [link("/reportes", "Reportes", "reportes")] : [])],
    },
    {
      title: "Administración",
      items: [
        ...(hasPermission(user, "usuarios.ver") ? [link("/usuarios", "Usuarios", "usuarios")] : []),
        ...(hasPermission(user, "permisos.gestionar") ? [link("/configuracion/roles", "Roles y permisos", "roles")] : []),
        ...(hasPermission(user, "configuracion.gestionar") ? [link("/configuracion/diagnostico", "Configuración", "configuracion")] : []),
      ],
    },
  ];
  return groups.filter((g) => g.items.length > 0);
}

function link(href: string, label: string, iconKey: NavIconKey): NavLink {
  return { href, label, iconKey };
}
