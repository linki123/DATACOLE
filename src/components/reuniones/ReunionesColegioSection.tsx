import Link from "next/link";
import { NuevaReunionForm } from "@/components/reuniones/NuevaReunionForm";
import { getDatosFormularioReunion, listReuniones } from "@/modules/reuniones/services/reunion-service";

const ESTADO_LABEL: Record<string, string> = { PROGRAMADA: "Programada", REALIZADA: "Realizada", CANCELADA: "Cancelada" };

export async function ReunionesColegioSection({ colegioId, canGestionar }: { colegioId: string; canGestionar: boolean }) {
  const reuniones = await listReuniones(colegioId);
  const datos = canGestionar ? await getDatosFormularioReunion() : null;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Reuniones</h2>
      {datos ? <NuevaReunionForm colegioId={colegioId} modalidades={datos.modalidades} usuarios={datos.usuarios} /> : null}
      {reuniones.length === 0 ? (
        <p className="text-sm text-zinc-500">Sin reuniones registradas.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {reuniones.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-800">
              <span>
                <span className="font-medium">{r.asunto}</span>
                <span className="text-zinc-500"> · {r.fecha.toLocaleString("es")} · {ESTADO_LABEL[r.estado]}{r.modalidadNombre ? ` · ${r.modalidadNombre}` : ""}</span>
              </span>
              <Link href={`/reuniones/${r.id}`} className="underline">Ver</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
