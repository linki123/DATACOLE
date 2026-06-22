import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { AcuerdosEditor } from "@/components/reuniones/AcuerdosEditor";
import { ParticipantesEditor } from "@/components/reuniones/ParticipantesEditor";
import { ReunionGestion } from "@/components/reuniones/ReunionGestion";
import { NotFoundError } from "@/lib/errors";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { listContactos } from "@/modules/contactos/services/contacto-service";
import { getDatosFormularioReunion, getReunionDetail } from "@/modules/reuniones/services/reunion-service";
import type { ReunionDetail } from "@/modules/reuniones/types";

export const metadata: Metadata = { title: "Reunión | Sistema de Gestión de Colegios" };

const ESTADO_LABEL: Record<string, string> = { PROGRAMADA: "Programada", REALIZADA: "Realizada", CANCELADA: "Cancelada" };

export default async function ReunionPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "reuniones.ver")) return <AccessDenied />;

  const { id } = await params;
  let reunion: ReunionDetail;
  try {
    reunion = await getReunionDetail(id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const canGestionar = hasPermission(user, "reuniones.gestionar");
  const canVerContactos = hasPermission(user, "contactos.ver");
  const programada = reunion.estado === "PROGRAMADA";

  const datos = canGestionar ? await getDatosFormularioReunion() : { modalidades: [], usuarios: [] };
  const contactos = canVerContactos
    ? (await listContactos(reunion.colegioId)).filter((c) => c.activo).map((c) => ({ id: c.id, nombre: `${c.nombres} ${c.apellidos}` }))
    : [];
  const canAcuerdos = hasPermission(user, "acuerdos.gestionar");

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{reunion.asunto}</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {reunion.colegioNombre} · {reunion.fecha.toLocaleString("es")} · {ESTADO_LABEL[reunion.estado]}
            {reunion.modalidadNombre ? ` · ${reunion.modalidadNombre}` : ""}
            {reunion.responsableNombre ? ` · ${reunion.responsableNombre}` : ""}
          </p>
        </div>
        <Link href={`/colegios/${reunion.colegioId}`} className="text-sm text-zinc-600 underline dark:text-zinc-400">Volver al colegio</Link>
      </div>

      {reunion.estado !== "PROGRAMADA" && reunion.resultado ? (
        <section className="rounded-md border border-zinc-200 p-4 text-sm dark:border-zinc-800">
          <p className="text-xs uppercase text-zinc-500">Resultado</p>
          <p className="mt-1 whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">{reunion.resultado}</p>
        </section>
      ) : null}

      {programada && canGestionar ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Datos de la reunión</h2>
          <ReunionGestion reunion={reunion} modalidades={datos.modalidades} usuarios={datos.usuarios} />
        </section>
      ) : (
        <section className="text-sm text-zinc-600 dark:text-zinc-400">
          {reunion.descripcion ? <p className="whitespace-pre-wrap">{reunion.descripcion}</p> : null}
          {reunion.ubicacionEnlace ? <p className="mt-1">Ubicación/enlace: {reunion.ubicacionEnlace}</p> : null}
          {reunion.proximaFecha ? <p className="mt-1">Próxima fecha: {reunion.proximaFecha.toLocaleString("es")}</p> : null}
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Participantes</h2>
        <ParticipantesEditor
          reunionId={reunion.id}
          editable={programada && canGestionar}
          usuarios={datos.usuarios}
          contactos={contactos}
          participantesUsuarios={reunion.participantesUsuarios}
          participantesContactos={reunion.participantesContactos}
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Acuerdos</h2>
        <AcuerdosEditor reunionId={reunion.id} acuerdos={reunion.acuerdos} usuarios={datos.usuarios} canGestionar={canAcuerdos} />
      </section>
    </div>
  );
}
