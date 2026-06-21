import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = { title: "Panel | Sistema de Gestión de Colegios" };

type Card = { href: string; title: string; description: string };

/**
 * Panel de inicio: tarjetas de navegación según permisos. Sin métricas ni
 * gráficos (corresponden a la Fase 9 — Dashboard BI).
 */
export default async function DashboardHomePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const cards: Card[] = [
    hasPermission(user, "usuarios.ver") && {
      href: "/usuarios",
      title: "Usuarios",
      description: "Gestiona usuarios, roles y perfiles de asesor.",
    },
    hasPermission(user, "colegios.ver") && {
      href: "/colegios",
      title: "Colegios",
      description: "Administra colegios, estado y datos de contacto.",
    },
    hasPermission(user, "asesores.ver") && {
      href: "/asesores",
      title: "Asesores",
      description: "Carga, semáforo y asignación de colegios.",
    },
    hasPermission(user, "configuracion.gestionar") && {
      href: "/configuracion/diagnostico",
      title: "Configuración",
      description: "Módulos, criterios, escala y rangos del diagnóstico.",
    },
    { href: "/perfil/seguridad", title: "Mi seguridad", description: "Cambia tu contraseña." },
  ].filter((c): c is Card => Boolean(c));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Panel</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Bienvenido, {user.name}. Accede a los módulos disponibles según tus permisos.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="rounded-lg border border-zinc-200 p-5 transition-colors hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:border-zinc-700 dark:hover:bg-zinc-900"
          >
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">{card.title}</h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{card.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
