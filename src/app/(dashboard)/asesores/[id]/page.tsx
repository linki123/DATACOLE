import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { EmptyState } from "@/components/ui/EmptyState";
import { SemaforoBadge } from "@/components/asignaciones/SemaforoBadge";
import { AssignColegioForm } from "@/components/asignaciones/AssignColegioForm";
import { UnassignButton } from "@/components/asignaciones/UnassignButton";
import { MaxColegiosForm } from "@/components/asesores/MaxColegiosForm";
import { NotFoundError } from "@/lib/errors";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import {
  getAsesorConCarga,
  getColegiosAsignables,
} from "@/modules/asignaciones/services/asignacion-service";
import type { ColegioAsignable } from "@/modules/colegios/types";

export const metadata: Metadata = { title: "Gestión de asesor | Sistema de Gestión de Colegios" };

export default async function AsesorDetallePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "asesores.ver")) return <AccessDenied />;

  const { id } = await params;

  let data: Awaited<ReturnType<typeof getAsesorConCarga>>;
  try {
    data = await getAsesorConCarga(id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const canManage = hasPermission(user, "asignaciones.gestionar");
  const canGestionarAsesor = hasPermission(user, "asesores.gestionar");
  const asignables: ColegioAsignable[] = canManage ? await getColegiosAsignables() : [];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{data.asesor.name}</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">@{data.asesor.username}</p>
        </div>
        <Link href="/asesores" className="text-sm text-zinc-600 underline dark:text-zinc-400">Volver</Link>
      </div>

      <section className="flex items-center gap-3">
        <span className="text-sm">Carga: <strong>{data.usados}/{data.asesor.maxColegios}</strong></span>
        <SemaforoBadge nivel={data.nivel} />
      </section>

      {canGestionarAsesor ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Límite de colegios</h2>
          <MaxColegiosForm
            asesorProfileId={data.asesor.id}
            maxColegios={data.asesor.maxColegios}
            usados={data.usados}
          />
        </section>
      ) : null}

      {canManage ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Asignar colegio</h2>
          <AssignColegioForm
            asesorProfileId={data.asesor.id}
            colegios={asignables}
            completo={data.usados >= data.asesor.maxColegios}
          />
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Colegios asignados</h2>
        {data.asignados.length === 0 ? (
          <EmptyState title="Sin colegios" description="Este asesor no tiene colegios asignados." />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
                <tr>
                  <th className="px-4 py-2">Colegio</th>
                  <th className="px-4 py-2">Estado</th>
                  <th className="px-4 py-2">Ciudad</th>
                  {canManage ? <th className="px-4 py-2"></th> : null}
                </tr>
              </thead>
              <tbody>
                {data.asignados.map((a) => (
                  <tr key={a.asignacionId} className="border-b border-zinc-100 dark:border-zinc-800/60">
                    <td className="px-4 py-2 font-medium">
                      <Link href={`/colegios/${a.colegioId}`} className="text-zinc-700 underline dark:text-zinc-300">
                        {a.nombre}
                      </Link>
                    </td>
                    <td className="px-4 py-2">{a.estado ?? "—"}</td>
                    <td className="px-4 py-2">{a.ciudad ?? "—"}</td>
                    {canManage ? (
                      <td className="px-4 py-2 text-right">
                        <UnassignButton asignacionId={a.asignacionId} asesorProfileId={data.asesor.id} />
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
