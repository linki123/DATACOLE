import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { EmptyState } from "@/components/ui/EmptyState";
import { SemaforoBadge } from "@/components/asignaciones/SemaforoBadge";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getCargaAsesores } from "@/modules/asignaciones/services/asignacion-service";

export const metadata: Metadata = { title: "Asesores | Sistema de Gestión de Colegios" };

export default async function AsesoresPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "asesores.ver")) return <AccessDenied />;

  const cargas = await getCargaAsesores();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Asesores</h1>

      {cargas.length === 0 ? (
        <EmptyState title="Sin asesores" description="No hay usuarios con rol Asesor activos." />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
              <tr>
                <th className="px-4 py-2">Asesor</th>
                <th className="px-4 py-2">Carga</th>
                <th className="px-4 py-2">Semáforo</th>
                <th className="px-4 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {cargas.map((c) => (
                <tr key={c.asesorProfileId} className="border-b border-zinc-100 dark:border-zinc-800/60">
                  <td className="px-4 py-2">
                    <span className="font-medium">{c.name}</span>{" "}
                    <span className="text-zinc-500">@{c.username}</span>
                  </td>
                  <td className="px-4 py-2">{c.usados}/{c.max}</td>
                  <td className="px-4 py-2"><SemaforoBadge nivel={c.nivel} /></td>
                  <td className="px-4 py-2 text-right">
                    <Link href={`/asesores/${c.asesorProfileId}`} className="text-zinc-700 underline dark:text-zinc-300">
                      Gestionar
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
