import Link from "next/link";
import { EstadoPlanBadge, ProgressBar } from "@/components/recuperacion/PlanBadges";
import { NivelBadge } from "@/components/diagnosticos/NivelBadge";
import { listPlanesPorColegio } from "@/modules/recuperacion/services/plan-service";

/** Sección de planes de recuperación dentro del perfil 360 del colegio. */
export async function RecuperacionColegioSection({ colegioId }: { colegioId: string }) {
  const planes = await listPlanesPorColegio(colegioId);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium">Ruta de Inducciones</h2>
        <Link href={`/recuperacion?q=${encodeURIComponent(colegioId)}`} className="text-xs underline text-zinc-600 dark:text-zinc-400">
          Ver listado
        </Link>
      </div>
      {planes.length === 0 ? (
        <p className="text-sm text-zinc-500">
          Aún no hay ruta de inducciones. Cada colegio tiene una única ruta vigente, creada automáticamente al registrarlo.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {planes.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-200 px-3 py-2 dark:border-zinc-800">
              <span className="flex items-center gap-2 text-sm">
                <EstadoPlanBadge estado={p.estado} />
                <NivelBadge code={p.diagnosticoNivelCode} nombre={p.diagnosticoNivelNombre} />
                <span className="text-zinc-500">{p.fechaInicio.toLocaleDateString("es")}</span>
              </span>
              <span className="flex w-48 items-center gap-3">
                <ProgressBar value={p.progreso} />
                <Link href={`/recuperacion/${p.id}`} className="shrink-0 text-sm underline">
                  Ver
                </Link>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
