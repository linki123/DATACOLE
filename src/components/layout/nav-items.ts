import { hasPermission, type CurrentUser } from "@/lib/rbac";

/** Clave de icono SERIALIZABLE (los componentes Lucide no cruzan Server → Client). */
export type NavIconKey =
  | "dashboard"
  | "colegios"
  | "diagnostico"
  | "historial"
  | "asesores"
  | "recuperacion"
  | "agenda"
  | "reportes"
  | "metas"
  | "uso"
  | "entregables"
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
  // Navegación por grupos funcionales (divulgación por área). Adaptada a permisos:
  // un grupo sin elementos visibles se omite. Sin rutas inexistentes ni cambios de permiso.
  const groups: NavGroup[] = [
    {
      title: "Inicio",
      items: [
        // Jefatura → Dashboard ejecutivo; el resto (asesor) → su jornada operativa.
        hasPermission(user, "dashboard.ejecutivo.ver")
          ? { href: "/dashboard", label: "Dashboard", iconKey: "dashboard" as const }
          : { href: "/mi-jornada", label: "Mi jornada", iconKey: "dashboard" as const },
        ...(hasPermission(user, "agenda.ver") ? [link("/agenda", "Calendario", "agenda")] : []),
        ...(hasPermission(user, "notificaciones.ver") ? [{ href: "/alertas", label: "Alertas", iconKey: "alertas" as const, badge: noLeidas > 0 ? noLeidas : undefined }] : []),
      ],
    },
    {
      title: "Colegios",
      // Los diagnósticos también se abren desde la ficha del colegio; estos accesos son atajos.
      items: [
        ...(hasPermission(user, "colegios.ver") ? [link("/colegios", "Colegios", "colegios")] : []),
        ...(hasPermission(user, "diagnosticos.ver") ? [link("/diagnosticos", "Diagnóstico de uso", "diagnostico")] : []),
        ...(hasPermission(user, "diagnosticos.ver") ? [link("/diagnosticos/historial", "Historial de diagnósticos", "historial")] : []),
        ...(hasPermission(user, "recuperacion.ver") ? [link("/recuperacion", "Ruta de Inducciones", "recuperacion")] : []),
      ],
    },
    {
      title: "Análisis",
      items: [
        ...(hasPermission(user, "metas.ver") ? [link("/metas", "Metas", "metas")] : []),
        ...(hasPermission(user, "uso_modulos.ver") ? [link("/uso-modulos", "Uso de módulos", "uso")] : []),
        ...(hasPermission(user, "reportes.exportar") ? [link("/reportes", "Reportes", "reportes")] : []),
      ],
    },
    {
      title: "Administración",
      items: [
        ...(hasPermission(user, "entregables.ver") ? [link("/entregables", "Entregables", "entregables")] : []),
        ...(hasPermission(user, "asesores.ver") ? [link("/asesores", "Asesores", "asesores")] : []),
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
