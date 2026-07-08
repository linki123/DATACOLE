import Link from "next/link";
import { ClipboardCheck, History } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { NivelBadge } from "@/components/diagnosticos/NivelBadge";
import { listDiagnosticosPorColegio } from "@/modules/diagnosticos/services/diagnostico-service";
import { getRevisionesColegio } from "@/modules/diagnosticos/services/revision-service";
import type { RevisionColegioItem } from "@/modules/diagnosticos/repositories/revision-repository";

/**
 * Sección de diagnósticos dentro del perfil 360 del colegio: accesos directos
 * (realizar diagnóstico / ver historial) e historial reciente. La autorización y el
 * aislamiento se aplican en el servicio, no solo aquí. "Realizar diagnóstico" abre la
 * pantalla de entrada del colegio (continúa el borrador o inicia una nueva revisión);
 * visitar esa pantalla no crea registros.
 */
export async function DiagnosticoColegioSection({ colegioId, canCrear }: { colegioId: string; canCrear: boolean }) {
  const [diagnosticos, revisiones] = await Promise.all([
    listDiagnosticosPorColegio(colegioId),
    getRevisionesColegio(colegioId).catch(() => [] as RevisionColegioItem[]),
  ]);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-medium">Diagnóstico de uso</h2>
        <div className="flex flex-wrap gap-2">
          <Link href={`/diagnosticos/colegio/${colegioId}`} className={buttonClasses(canCrear ? "primary" : "secondary")}>
            <ClipboardCheck className="size-4" aria-hidden /> {canCrear ? "Realizar diagnóstico" : "Abrir diagnóstico"}
          </Link>
          <Link href={`/diagnosticos/historial?colegioId=${colegioId}`} className={buttonClasses("secondary")}>
            <History className="size-4" aria-hidden /> Ver historial
          </Link>
        </div>
      </div>

      {diagnosticos.length === 0 ? (
        <p className="text-sm text-zinc-500">Aún no hay diagnósticos para este colegio.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {diagnosticos.slice(0, 5).map((d) => (
            <li
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-800"
            >
              <span className="flex items-center gap-2">
                <span className="font-medium">{d.estado === "BORRADOR" ? "Borrador" : "Finalizado"}</span>
                <span className="text-zinc-500">{d.createdAt.toLocaleDateString("es")}</span>
                {d.porcentaje !== null ? (
                  <>
                    <span>{d.porcentaje.toFixed(2)}%</span>
                    <NivelBadge code={d.nivelCode} nombre={d.nivelNombre} />
                  </>
                ) : null}
              </span>
              <Link href={`/diagnosticos/${d.id}`} className="underline">
                {d.estado === "BORRADOR" ? "Continuar" : "Ver detalle"}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <RevisionesColegio revisiones={revisiones} />
    </section>
  );
}

/** Historial de revisiones del colegio: con/sin cambios, fecha, asesor y cambios. */
function RevisionesColegio({ revisiones }: { revisiones: RevisionColegioItem[] }) {
  if (revisiones.length === 0) return null;
  return (
    <div className="mt-2 flex flex-col gap-2">
      <h3 className="text-sm font-semibold text-foreground">Revisiones registradas</h3>
      <ul className="flex flex-col gap-2">
        {revisiones.map((r) => {
          const conCambios = r.resultado === "CON_CAMBIOS";
          const diagId = r.diagnosticoNuevoId ?? r.diagnosticoBaseId;
          return (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-800">
              <span className="flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${conCambios ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200" : "border-zinc-300 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"}`}>
                  {conCambios ? "Revisión con cambios" : "Revisión sin cambios"}
                </span>
                <span className="text-zinc-500">{r.revisadaAt.toLocaleString("es", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                {r.asesorNombre ? <span className="text-zinc-500">· {r.asesorNombre}</span> : null}
                <span className="text-zinc-500">· {r.cantidadCambios} cambio(s) de {r.cantidadCriteriosRevisados}</span>
                {r.porcentajeObservado !== null ? (
                  <span className="flex items-center gap-1">· {r.porcentajeObservado.toFixed(2)}% <NivelBadge code={r.nivelObservadoCode} nombre={r.nivelObservadoNombre} /></span>
                ) : null}
              </span>
              {diagId ? <Link href={`/diagnosticos/${diagId}`} className="underline">Ver diagnóstico</Link> : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
