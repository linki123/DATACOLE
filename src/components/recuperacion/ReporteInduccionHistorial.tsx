import type { ReporteInduccionItem } from "@/modules/recuperacion/repositories/reporte-induccion-repository";

function ReporteCard({ r, actual }: { r: ReporteInduccionItem; actual: boolean }) {
  return (
    <article className={`flex flex-col gap-1 rounded-md border p-3 text-sm ${actual ? "border-sky-300 dark:border-sky-800" : "border-zinc-200 dark:border-zinc-800"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-zinc-500">
          {r.createdAt.toLocaleString("es")} · {r.creadoPorNombre ?? "Sistema"}
        </span>
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${r.estado === "CERRADO" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"}`}>
          {r.estado === "CERRADO" ? "Cierre" : "En progreso"}
        </span>
      </div>
      <dl className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
        {r.responsableNombre ? <Field label="Responsable" value={r.responsableNombre} /> : null}
        {r.registroHelpdesk ? <Field label="Helpdesk" value={r.registroHelpdesk} /> : null}
        {r.acuerdosCierre ? <Field label="Acuerdos" value={r.acuerdosCierre} /> : null}
        {r.proximaAccion ? <Field label="Próxima acción" value={r.proximaAccion} /> : null}
        {r.proximaFecha ? <Field label="Próxima fecha" value={r.proximaFecha.toLocaleDateString("es")} /> : null}
        {r.observaciones ? <Field label="Observaciones" value={r.observaciones} /> : null}
      </dl>
      {r.capturaUrl || r.grabacionUrl ? (
        <div className="flex flex-wrap gap-3 text-xs">
          {r.capturaUrl ? <a href={r.capturaUrl} target="_blank" rel="noopener noreferrer" className="text-sky-700 underline dark:text-sky-400">Captura</a> : null}
          {r.grabacionUrl ? <a href={r.grabacionUrl} target="_blank" rel="noopener noreferrer" className="text-sky-700 underline dark:text-sky-400">Grabación</a> : null}
        </div>
      ) : null}
    </article>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase text-zinc-500">{label}</dt>
      <dd className="whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">{value}</dd>
    </div>
  );
}

/** Reporte actual (último) + historial de seguimiento (anteriores). No sobrescribe nada. */
export function ReporteInduccionHistorial({ reportes }: { reportes: ReporteInduccionItem[] }) {
  if (reportes.length === 0) {
    return <p className="text-sm text-zinc-500">Aún no hay reportes para esta inducción.</p>;
  }
  const [actual, ...anteriores] = reportes;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h4 className="text-sm font-medium">Reporte actual</h4>
        <ReporteCard r={actual} actual />
      </div>
      {anteriores.length > 0 ? (
        <details className="flex flex-col gap-2">
          <summary className="cursor-pointer text-sm font-medium text-zinc-600 dark:text-zinc-400">Historial de seguimiento ({anteriores.length})</summary>
          <div className="mt-2 flex flex-col gap-2">
            {anteriores.map((r) => <ReporteCard key={r.id} r={r} actual={false} />)}
          </div>
        </details>
      ) : null}
    </div>
  );
}
