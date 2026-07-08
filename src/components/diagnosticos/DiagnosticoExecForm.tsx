"use client";

import { useActionState, useMemo, useState } from "react";
import { ChevronDown, ArrowUpRight, ArrowDownRight, Minus, Sparkles, CircleHelp } from "lucide-react";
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
  /** Nota de la revisión anterior (base) por criterio. Ausente = criterio nuevo. */
  anterior?: Record<string, string | null>;
  /** Sugerencia vigente (evolución por inducciones) por criterio. */
  sugerido?: Record<string, string | null>;
};

type Estado = "MEJORO" | "EMPEORO" | "SIN_CAMBIOS" | "NUEVO" | "SIN_EVALUAR";

const META: Record<Estado, { label: string; clase: string; icon: typeof Minus }> = {
  MEJORO: { label: "Mejoró", clase: "text-emerald-700 dark:text-emerald-400", icon: ArrowUpRight },
  EMPEORO: { label: "Empeoró", clase: "text-red-700 dark:text-red-400", icon: ArrowDownRight },
  SIN_CAMBIOS: { label: "Sin cambios", clase: "text-muted", icon: Minus },
  NUEVO: { label: "Nuevo", clase: "text-primary-700 dark:text-primary-300", icon: Sparkles },
  SIN_EVALUAR: { label: "Sin evaluar", clase: "text-amber-700 dark:text-amber-400", icon: CircleHelp },
};

/**
 * Ejecución del borrador: una calificación por criterio (escala congelada). Módulos
 * COLAPSABLES (abiertos solo los que tienen criterios sin evaluar). Por criterio
 * muestra la nota de la revisión anterior, la sugerencia por recuperación y el cambio
 * en vivo. Cálculo y nivel se resuelven en el servidor al finalizar.
 */
export function DiagnosticoExecForm({ id, detalles, escala, anterior = {}, sugerido = {} }: Props) {
  const [respuestas, setRespuestas] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const d of detalles) init[d.criterioCode] = d.calificacionCode ?? "";
    return init;
  });
  const [state, action] = useActionState(guardarRespuestasAction, undefined);
  const err = state && !state.ok ? state.error.message : undefined;
  const guardado = state?.ok === true;

  const valorPorNota = useMemo(() => new Map(escala.map((e) => [e.code, e.valor])), [escala]);
  const etiquetaPorNota = useMemo(() => new Map(escala.map((e) => [e.code, e.etiqueta])), [escala]);
  const tieneBase = useMemo(() => Object.keys(anterior).length > 0, [anterior]);

  // Estado de cambio del criterio (en vivo) frente a la revisión anterior.
  function estadoDe(code: string, actual: string): Estado {
    if (actual === "") return "SIN_EVALUAR";
    if (!(code in anterior)) return tieneBase ? "NUEVO" : "SIN_CAMBIOS";
    const prev = anterior[code];
    if (prev === null || prev === undefined) return "NUEVO";
    const va = valorPorNota.get(actual);
    const vp = valorPorNota.get(prev);
    if (va === undefined || vp === undefined) return "SIN_CAMBIOS";
    if (va > vp) return "MEJORO";
    if (va < vp) return "EMPEORO";
    return "SIN_CAMBIOS";
  }

  const respondidos = useMemo(() => Object.values(respuestas).filter((v) => v !== "").length, [respuestas]);
  const total = detalles.length;

  // Resumen en vivo (mejoras / retrocesos / sin evaluar).
  const resumen = useMemo(() => {
    let mejoras = 0, retrocesos = 0, sinEvaluar = 0;
    for (const d of detalles) {
      const e = estadoDe(d.criterioCode, respuestas[d.criterioCode] ?? "");
      if (e === "MEJORO") mejoras++;
      else if (e === "EMPEORO") retrocesos++;
      else if (e === "SIN_EVALUAR") sinEvaluar++;
    }
    return { mejoras, retrocesos, sinEvaluar };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detalles, respuestas, anterior, valorPorNota, tieneBase]);

  const grupos = useMemo(() => {
    const map = new Map<string, { code: string; nombre: string; items: DiagnosticoDetalleItem[] }>();
    for (const d of detalles) {
      const g = map.get(d.moduloCode) ?? { code: d.moduloCode, nombre: d.moduloNombre, items: [] };
      g.items.push(d);
      map.set(d.moduloCode, g);
    }
    return [...map.values()];
  }, [detalles]);

  // Abre inicialmente solo los módulos con criterios SIN EVALUAR (los demás, colapsados).
  const [abiertos, setAbiertos] = useState<Set<string>>(() => new Set(grupos.filter((g) => g.items.some((d) => !d.calificacionCode)).map((g) => g.code)));

  return (
    <form action={action} className="flex flex-col gap-4 pb-24">
      <input type="hidden" name="id" value={id} />

      {grupos.map((g) => {
        const pendientes = g.items.filter((d) => (respuestas[d.criterioCode] ?? "") === "").length;
        return (
          <details
            key={g.code}
            open={abiertos.has(g.code)}
            onToggle={(e) => {
              const isOpen = e.currentTarget.open;
              setAbiertos((prev) => {
                const nuevosAbiertos = new Set(prev);
                if (isOpen) nuevosAbiertos.add(g.code);
                else nuevosAbiertos.delete(g.code);
                return nuevosAbiertos;
              });
            }}
            className="group surface-card overflow-hidden p-0"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 focus-ring [&::-webkit-details-marker]:hidden">
              <span className="text-sm font-semibold text-foreground">{g.nombre}</span>
              <span className="flex items-center gap-2">
                {pendientes > 0 ? (
                  <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">{pendientes} sin evaluar</span>
                ) : (
                  <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">Completo</span>
                )}
                <ChevronDown className="size-4 text-muted transition-transform duration-200 motion-reduce:transition-none group-open:rotate-180" aria-hidden />
              </span>
            </summary>
            <div className="flex flex-col divide-y divide-app-border border-t border-app-border">
              {g.items.map((d) => {
                const actual = respuestas[d.criterioCode] ?? "";
                const sinEvaluar = actual === "";
                const estado = estadoDe(d.criterioCode, actual);
                const meta = META[estado];
                const Icon = meta.icon;
                // En el primer diagnóstico no hay con qué comparar: solo marcamos "sin evaluar".
                const mostrarBadge = tieneBase || estado === "SIN_EVALUAR";
                const notaAnterior = d.criterioCode in anterior ? anterior[d.criterioCode] : null;
                const notaSugerida = sugerido[d.criterioCode] ?? null;
                // Mostrar la sugerencia por recuperación solo si difiere de la nota anterior.
                const mostrarSugerencia = notaSugerida !== null && notaSugerida !== notaAnterior;
                return (
                  <div key={d.criterioCode} className="flex flex-col gap-1.5 px-4 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor={`crit-${d.criterioCode}`} className="text-sm">
                        {d.criterioNombre} <span className="text-xs text-muted">(peso {d.pesoCriterio})</span>
                      </label>
                      <div className="flex items-center gap-2">
                        {mostrarBadge ? <span className={`inline-flex items-center gap-1 text-xs font-medium ${meta.clase}`}><Icon className="size-3.5" aria-hidden />{meta.label}</span> : null}
                        <select
                          id={`crit-${d.criterioCode}`}
                          name={`crit-${d.criterioCode}`}
                          value={actual}
                          onChange={(e) => setRespuestas((prev) => ({ ...prev, [d.criterioCode]: e.target.value }))}
                          className={`${fieldControlClass} w-44 ${sinEvaluar ? "border-amber-300 dark:border-amber-800" : ""}`}
                        >
                          <option value="">— Sin responder —</option>
                          {escala.map((c) => <option key={c.code} value={c.code}>{c.etiqueta} ({c.valor})</option>)}
                        </select>
                      </div>
                    </div>
                    {/* Diferenciación clara: última revisión / sugerencia por recuperación / valor actual. */}
                    <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted">
                      <span>Última revisión: <span className="font-medium text-foreground">{notaAnterior ? (etiquetaPorNota.get(notaAnterior) ?? notaAnterior) : (tieneBase ? "Nuevo" : "—")}</span></span>
                      {mostrarSugerencia ? (
                        <span className="text-primary-700 dark:text-primary-300">Sugerencia por inducciones: <span className="font-medium">{etiquetaPorNota.get(notaSugerida!) ?? notaSugerida}</span></span>
                      ) : null}
                      <span>Valor de esta revisión: <span className="font-medium text-foreground">{actual ? (etiquetaPorNota.get(actual) ?? actual) : "Sin evaluar"}</span></span>
                    </div>
                  </div>
                );
              })}
            </div>
          </details>
        );
      })}

      {/* Acciones persistentes (sticky) con el progreso y el resumen en vivo. */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-app-border bg-surface/95 px-4 py-3 backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted" aria-live="polite">
            <span>Progreso: <strong className="text-foreground">{respondidos}</strong> / {total}</span>
            {tieneBase ? (
              <>
                <span className="text-emerald-700 dark:text-emerald-400">{resumen.mejoras} mejora(s)</span>
                <span className="text-red-700 dark:text-red-400">{resumen.retrocesos} retroceso(s)</span>
              </>
            ) : null}
            {resumen.sinEvaluar > 0 ? <span className="text-amber-700 dark:text-amber-400">{resumen.sinEvaluar} sin evaluar</span> : null}
          </span>
          <div className="flex items-center gap-3">
            {guardado ? <span className="text-sm text-emerald-600 dark:text-emerald-400">Borrador guardado.</span> : null}
            <SubmitButton pendingText="Guardando…">Guardar borrador</SubmitButton>
          </div>
        </div>
      </div>
      {err ? <Alert variant="error">{err}</Alert> : null}
    </form>
  );
}
