import Link from "next/link";
import { TicketsTable } from "@/components/tickets/TicketsTable";
import { listTickets } from "@/modules/tickets/services/ticket-service";

/** Sección de tickets dentro del perfil 360 del colegio. */
export async function TicketsColegioSection({ colegioId, canCrear }: { colegioId: string; canCrear: boolean }) {
  const result = await listTickets({ filters: { colegioId }, pagination: { page: 1, pageSize: 10 } });

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium">Tickets</h2>
        <div className="flex gap-3 text-sm">
          <Link href={`/tickets?colegioId=${colegioId}`} className="underline">Ver todos</Link>
          {canCrear ? <Link href={`/tickets/nuevo?colegioId=${colegioId}`} className="underline">Nuevo ticket</Link> : null}
        </div>
      </div>
      {result.items.length === 0 ? <p className="text-sm text-zinc-500">Sin tickets.</p> : <TicketsTable items={result.items} />}
    </section>
  );
}
