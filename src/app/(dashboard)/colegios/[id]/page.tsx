import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { ColegioForm } from "@/components/colegios/ColegioForm";
import { ColegioStatusActions } from "@/components/colegios/ColegioStatusActions";
import { DiagnosticoColegioSection } from "@/components/diagnosticos/DiagnosticoColegioSection";
import { RecuperacionColegioSection } from "@/components/recuperacion/RecuperacionColegioSection";
import { ContactosColegioSection } from "@/components/contactos/ContactosColegioSection";
import { ReunionesColegioSection } from "@/components/reuniones/ReunionesColegioSection";
import { TicketsColegioSection } from "@/components/tickets/TicketsColegioSection";
import { Resumen360Section } from "@/components/dashboard/Resumen360Section";
import { NotFoundError } from "@/lib/errors";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { listActiveEstados } from "@/modules/configuracion/repositories/estado-repository";
import { getColegioDetail } from "@/modules/colegios/services/colegio-service";
import { updateColegioAction } from "@/modules/colegios/actions/update-colegio";
import type { ColegioDetail } from "@/modules/colegios/types";

export const metadata: Metadata = { title: "Gestión de colegio | Sistema de Gestión de Colegios" };

export default async function ColegioDetallePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "colegios.ver")) return <AccessDenied />;

  const { id } = await params;

  let colegio: ColegioDetail;
  try {
    colegio = await getColegioDetail(id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const canEdit = hasPermission(user, "colegios.editar");
  const canDeactivate = hasPermission(user, "colegios.desactivar");
  const estados = canEdit ? await listActiveEstados() : [];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{colegio.nombre}</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {colegio.estado?.nombre ?? "Sin estado"} · {colegio.activo ? "Activo" : "Inactivo"}
          </p>
        </div>
        <Link href="/colegios" className="text-sm text-zinc-600 underline dark:text-zinc-400">Volver</Link>
      </div>

      <Resumen360Section colegioId={colegio.id} />

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Asesor asignado</h2>
        {colegio.asesorActual ? (
          <p className="text-sm text-zinc-700 dark:text-zinc-300">
            {colegio.asesorActual.name} <span className="text-zinc-500">@{colegio.asesorActual.username}</span>
            {hasPermission(user, "asesores.ver") ? (
              <>
                {" · "}
                <Link href={`/asesores/${colegio.asesorActual.asesorProfileId}`} className="underline">
                  Gestionar asignaciones
                </Link>
              </>
            ) : null}
          </p>
        ) : (
          <p className="text-sm text-zinc-500">
            Sin asesor asignado.
            {hasPermission(user, "asignaciones.gestionar") ? (
              <>
                {" "}
                <Link href="/asesores" className="underline">Asignar desde Asesores</Link>.
              </>
            ) : null}
          </p>
        )}
      </section>

      {canEdit ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Datos</h2>
          <ColegioForm
            action={updateColegioAction}
            estados={estados}
            id={colegio.id}
            defaults={colegio}
            extraEstado={colegio.estado ? { id: colegio.estado.id, nombre: colegio.estado.nombre } : null}
            submitLabel="Guardar"
          />
        </section>
      ) : null}

      {canDeactivate ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Estado del registro</h2>
          <ColegioStatusActions id={colegio.id} activo={colegio.activo} />
        </section>
      ) : null}

      {hasPermission(user, "diagnosticos.ver") ? (
        <DiagnosticoColegioSection colegioId={colegio.id} canCrear={hasPermission(user, "diagnosticos.crear")} />
      ) : null}

      {hasPermission(user, "recuperacion.ver") ? <RecuperacionColegioSection colegioId={colegio.id} /> : null}

      {hasPermission(user, "contactos.ver") ? (
        <ContactosColegioSection colegioId={colegio.id} canGestionar={hasPermission(user, "contactos.gestionar")} />
      ) : null}

      {hasPermission(user, "reuniones.ver") ? (
        <ReunionesColegioSection colegioId={colegio.id} canGestionar={hasPermission(user, "reuniones.gestionar")} />
      ) : null}

      {hasPermission(user, "tickets.ver") ? (
        <TicketsColegioSection colegioId={colegio.id} canCrear={hasPermission(user, "tickets.crear")} />
      ) : null}
    </div>
  );
}
