"use client";

import { useRouter } from "next/navigation";
import { InduccionEstadoBadge } from "@/components/recuperacion/InduccionEstadoBadge";
import type { EstadoInduccion } from "@/modules/recuperacion/induccion-estado";
import { enlaceInduccion } from "@/modules/recuperacion/navegacion";

export type PasoInduccion = { id: string; nombre: string; estado: EstadoInduccion; progreso: number };

/**
 * Stepper de inducciones. Cambiar de inducción actualiza el query param con
 * `router.replace(..., { scroll: false })`: conserva la posición de scroll, no recarga
 * la página, mantiene la URL compartible y respeta atrás/adelante. Tras seleccionar,
 * mueve el foco al encabezado de la ficha (accesible).
 */
export function InduccionStepper({ planId, inducciones, selectedId }: { planId: string; inducciones: PasoInduccion[]; selectedId: string | null }) {
  const router = useRouter();

  function seleccionar(id: string) {
    router.replace(enlaceInduccion(planId, id), { scroll: false });
    // Mueve el foco al contenido sin saltar el scroll.
    requestAnimationFrame(() => document.getElementById("ficha-induccion")?.focus({ preventScroll: true }));
  }

  return (
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Inducciones del plan">
      {inducciones.map((ind) => {
        const activo = ind.id === selectedId;
        return (
          <button
            key={ind.id}
            type="button"
            role="tab"
            aria-selected={activo}
            onClick={() => seleccionar(ind.id)}
            className={`flex w-44 flex-col gap-1 rounded-lg border p-3 text-left transition-colors ${activo ? "border-sky-400 bg-sky-50 dark:border-sky-700 dark:bg-sky-950/30" : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"}`}
          >
            <span className="truncate text-sm font-medium">{ind.nombre}</span>
            <InduccionEstadoBadge estado={ind.estado} progreso={ind.progreso} />
            <div className="h-1.5 w-full overflow-hidden rounded bg-zinc-200 dark:bg-zinc-800">
              <div className="h-full rounded bg-zinc-500 dark:bg-zinc-400" style={{ width: `${Math.max(0, Math.min(100, ind.progreso))}%` }} aria-hidden />
            </div>
          </button>
        );
      })}
    </div>
  );
}
