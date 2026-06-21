import Link from "next/link";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { NivelBadge } from "@/components/diagnosticos/NivelBadge";
import { crearBorradorAction } from "@/modules/diagnosticos/actions/diagnostico-actions";
import { listDiagnosticosPorColegio } from "@/modules/diagnosticos/services/diagnostico-service";

/**
 * Sección de diagnósticos dentro del perfil 360 del colegio: historial + acción
 * para iniciar un nuevo borrador. La autorización y el aislamiento se aplican en
 * el servicio, no solo aquí.
 */
export async function DiagnosticoColegioSection({ colegioId, canCrear }: { colegioId: string; canCrear: boolean }) {
  const diagnosticos = await listDiagnosticosPorColegio(colegioId);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium">Diagnósticos</h2>
        {canCrear ? (
          <ConfirmSubmit action={crearBorradorAction} hidden={{ colegioId }} label="Iniciar diagnóstico" />
        ) : null}
      </div>

      {diagnosticos.length === 0 ? (
        <p className="text-sm text-zinc-500">Aún no hay diagnósticos para este colegio.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {diagnosticos.map((d) => (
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
    </section>
  );
}
