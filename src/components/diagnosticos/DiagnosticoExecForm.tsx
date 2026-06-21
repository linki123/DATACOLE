"use client";

import { useActionState, useMemo, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { guardarRespuestasAction } from "@/modules/diagnosticos/actions/diagnostico-actions";
import type { EscalaItem } from "@/modules/diagnosticos/calculo";
import type { DiagnosticoDetalleItem } from "@/modules/diagnosticos/types";

type Props = {
  id: string;
  detalles: DiagnosticoDetalleItem[];
  escala: EscalaItem[];
};

/**
 * Formulario de ejecución del borrador: una calificación por criterio (de la
 * escala congelada del diagnóstico). Guarda el borrador; el cálculo y el nivel se
 * resuelven en el servidor al finalizar. Muestra progreso de criterios respondidos.
 */
export function DiagnosticoExecForm({ id, detalles, escala }: Props) {
  const [respuestas, setRespuestas] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const d of detalles) init[d.criterioCode] = d.calificacionCode ?? "";
    return init;
  });
  const [state, action] = useActionState(guardarRespuestasAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  const guardado = state?.ok === true;

  const respondidos = useMemo(() => Object.values(respuestas).filter((v) => v !== "").length, [respuestas]);
  const total = detalles.length;

  // Agrupa por módulo conservando el orden.
  const grupos = useMemo(() => {
    const map = new Map<string, { nombre: string; items: DiagnosticoDetalleItem[] }>();
    for (const d of detalles) {
      const g = map.get(d.moduloCode) ?? { nombre: d.moduloNombre, items: [] };
      g.items.push(d);
      map.set(d.moduloCode, g);
    }
    return [...map.values()];
  }, [detalles]);

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="id" value={id} />
      <div
        className="sticky top-0 z-10 rounded-md border border-zinc-200 bg-white/90 px-3 py-2 text-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/90"
        aria-live="polite"
      >
        Progreso: <strong>{respondidos}</strong> / {total} criterios respondidos
      </div>

      {grupos.map((g) => (
        <fieldset key={g.nombre} className="flex flex-col gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <legend className="px-1 text-sm font-semibold">{g.nombre}</legend>
          {g.items.map((d) => (
            <div key={d.criterioCode} className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor={`crit-${d.criterioCode}`} className="text-sm">
                {d.criterioNombre} <span className="text-xs text-zinc-500">(peso {d.pesoCriterio})</span>
              </label>
              <select
                id={`crit-${d.criterioCode}`}
                name={`crit-${d.criterioCode}`}
                value={respuestas[d.criterioCode] ?? ""}
                onChange={(e) => setRespuestas((prev) => ({ ...prev, [d.criterioCode]: e.target.value }))}
                className={`${fieldControlClass} w-44`}
              >
                <option value="">— Sin responder —</option>
                {escala.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.etiqueta} ({c.valor})
                  </option>
                ))}
              </select>
            </div>
          ))}
        </fieldset>
      ))}

      <div className="flex items-center gap-3">
        <SubmitButton pendingText="Guardando…">Guardar borrador</SubmitButton>
        {guardado ? <span className="text-sm text-green-600 dark:text-green-400">Borrador guardado.</span> : null}
      </div>
      {err ? <Alert variant="error">{err}</Alert> : null}
    </form>
  );
}
