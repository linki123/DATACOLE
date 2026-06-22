import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { EstadoTicketBadge, SlaBadge } from "@/components/tickets/TicketBadges";
import { TicketAcciones } from "@/components/tickets/TicketAcciones";
import { TicketAdjuntoUploader } from "@/components/tickets/TicketAdjuntoUploader";
import { NotFoundError } from "@/lib/errors";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getCatalogosTicket, getTicketDetail, getUsuariosAsignables } from "@/modules/tickets/services/ticket-service";
import type { TicketDetail } from "@/modules/tickets/types";

export const metadata: Metadata = { title: "Ticket | Sistema de Gestión de Colegios" };

function Metric({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
      <p className="text-xs uppercase text-zinc-500">{label}</p>
      <div className="mt-1 text-sm">{value}</div>
    </div>
  );
}

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "tickets.ver")) return <AccessDenied />;

  const { id } = await params;
  let ticket: TicketDetail;
  try {
    ticket = await getTicketDetail(id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const canGestionar = hasPermission(user, "tickets.gestionar");
  const canAsignar = hasPermission(user, "tickets.asignar");
  const canCerrar = hasPermission(user, "tickets.cerrar");
  const soloLectura = ticket.estado === "RESUELTO" || ticket.estado === "CERRADO" || ticket.estado === "CANCELADO";
  const [catalogos, usuarios] = await Promise.all([
    getCatalogosTicket(),
    canAsignar ? getUsuariosAsignables() : Promise.resolve([] as { id: string; name: string }[]),
  ]);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">{ticket.asunto}</h1>
          <p className="flex flex-wrap items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
            <EstadoTicketBadge estado={ticket.estado} />
            <Link href={`/colegios/${ticket.colegioId}`} className="underline">{ticket.colegioNombre}</Link>
            {ticket.acuerdoId ? <span className="text-xs text-zinc-500">· generado desde un acuerdo</span> : null}
          </p>
        </div>
        <Link href="/tickets" className="text-sm text-zinc-600 underline dark:text-zinc-400">Volver a tickets</Link>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Prioridad" value={ticket.prioridadNombre ?? "—"} />
        <Metric label="Categoría" value={ticket.categoriaNombre ?? "—"} />
        <Metric label="Responsable" value={ticket.asignadoNombre ?? "Sin asignar"} />
        <Metric label="SLA resolución" value={<SlaBadge estado={ticket.sla.resolucion.estado} />} />
        <Metric label="SLA 1.ª respuesta" value={<SlaBadge estado={ticket.sla.primeraRespuesta.estado} />} />
        <Metric label="Límite resolución" value={<span className="text-xs">{ticket.fechaLimite.toLocaleString("es")}</span>} />
        <Metric label="Política SLA" value={<span className="text-xs">{ticket.snapshot.policyNombre} ({ticket.snapshot.resolucionHoras}h)</span>} />
        <Metric label="Creado" value={<span className="text-xs">{ticket.createdAt.toLocaleString("es")}</span>} />
      </section>

      {ticket.descripcion ? (
        <section className="rounded-md border border-zinc-200 p-4 text-sm dark:border-zinc-800">
          <p className="text-xs uppercase text-zinc-500">Descripción</p>
          <p className="mt-1 whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">{ticket.descripcion}</p>
        </section>
      ) : null}

      {canGestionar || canCerrar || canAsignar ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Acciones</h2>
          <TicketAcciones
            id={ticket.id}
            estado={ticket.estado}
            asignadoUserId={ticket.asignadoUserId}
            usuarios={usuarios}
            categorias={catalogos.categorias}
            prioridades={catalogos.prioridades}
            canGestionar={canGestionar}
            canAsignar={canAsignar}
            canCerrar={canCerrar}
          />
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Adjuntos</h2>
        {ticket.adjuntos.length === 0 ? <p className="text-sm text-zinc-500">Sin adjuntos.</p> : (
          <ul className="flex flex-col gap-1 text-sm">
            {ticket.adjuntos.map((a) => (
              <li key={a.id}>
                {a.tipo === "URL" && a.urlExterna ? (
                  <a href={a.urlExterna} target="_blank" rel="noopener noreferrer" className="underline">{a.nombre}</a>
                ) : (
                  <a href={`/api/tickets/evidencias/${a.id}`} target="_blank" rel="noopener noreferrer" className="underline">{a.nombre}</a>
                )}
              </li>
            ))}
          </ul>
        )}
        {canGestionar && !soloLectura ? <TicketAdjuntoUploader ticketId={ticket.id} /> : null}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Historial</h2>
        <ul className="flex flex-col gap-2">
          {ticket.eventos.map((e) => (
            <li key={e.id} className="rounded-md border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-800">
              <span className="font-medium">{e.tipo}</span>
              <span className="text-zinc-500"> · {e.autorNombre ?? "Sistema"} · {e.createdAt.toLocaleString("es")}</span>
              {e.comentario ? <p className="mt-1 whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">{e.comentario}</p> : null}
            </li>
          ))}
          {ticket.eventos.length === 0 ? <li className="text-sm text-zinc-500">Sin eventos.</li> : null}
        </ul>
      </section>
    </div>
  );
}
