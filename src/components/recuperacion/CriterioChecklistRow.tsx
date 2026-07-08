"use client";

import { useActionState, useRef, useState } from "react";
import { MessageSquarePlus } from "lucide-react";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { cambiarComentarioAction, cambiarCompletadoAction } from "@/modules/recuperacion/actions/plan-actions";
import type { TareaItem } from "@/modules/recuperacion/types";

function formatoEdicion(fecha: Date | null, autor: string | null): string | null {
  if (!fecha) return null;
  const f = `${fecha.toLocaleDateString("es")} ${fecha.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}`;
  return autor ? `Editado: ${f} · ${autor}` : `Editado: ${f}`;
}

/**
 * Fila compacta de un CRITERIO (checklist): checkbox + nombre + fecha de última edición,
 * con un comentario opcional desplegable. Marcar/desmarcar guarda al instante; el comentario
 * se guarda al perder el foco o con el botón, mostrando «Guardado». El autor y la fecha los
 * fija el servidor desde la sesión (no hay selección de responsable).
 */
export function CriterioChecklistRow({ planId, criterio, canEdit }: { planId: string; criterio: TareaItem; canEdit: boolean }) {
  // `isPending` evita la doble marca: el checkbox se deshabilita mientras se guarda,
  // así un segundo clic no se pierde durante la revalidación del primero.
  const [chkState, chkAction, chkPending] = useActionState(cambiarCompletadoAction, undefined);
  const [comState, comAction] = useActionState(cambiarComentarioAction, undefined);
  const chkForm = useRef<HTMLFormElement>(null);
  const chkValor = useRef<HTMLInputElement>(null);
  const comForm = useRef<HTMLFormElement>(null);
  const [comentario, setComentario] = useState(criterio.comentario ?? "");

  const edicion = formatoEdicion(criterio.ultimaEdicionAt, criterio.editadoPorNombre);
  const original = criterio.comentario ?? "";

  return (
    <div className="flex flex-col gap-1 py-2.5">
      <div className="flex items-start gap-3">
        {/* Checkbox: guarda al cambiar (envía el estado destino). */}
        <form ref={chkForm} action={chkAction} className="pt-0.5">
          <input type="hidden" name="planId" value={planId} />
          <input type="hidden" name="tareaId" value={criterio.id} />
          <input ref={chkValor} type="hidden" name="completado" value={String(criterio.completado)} />
          <input
            type="checkbox"
            checked={criterio.completado}
            disabled={!canEdit || chkPending}
            onChange={(e) => {
              chkValor.current!.value = String(e.target.checked);
              chkForm.current!.requestSubmit();
            }}
            aria-label={`Marcar “${criterio.titulo}” como completado`}
            className="size-4 cursor-pointer rounded border-zinc-300 text-emerald-600 focus-ring disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-600"
          />
        </form>

        <div className="min-w-0 flex-1">
          <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
            <span className={`text-sm font-medium ${criterio.completado ? "text-foreground" : "text-foreground"}`}>{criterio.titulo}</span>
            <span className="shrink-0 text-xs text-muted sm:text-right">{edicion ?? "Sin ediciones"}</span>
          </div>
          {criterio.descripcion ? <p className="mt-0.5 text-xs text-muted">{criterio.descripcion}</p> : null}

          {/* Comentario opcional: cerrado salvo que ya exista (evita saturar). */}
          <details className="mt-1" open={Boolean(criterio.comentario)}>
            <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-primary-700 hover:underline dark:text-primary-300 [&::-webkit-details-marker]:hidden">
              <MessageSquarePlus className="size-3.5" aria-hidden />
              {criterio.comentario ? "Ver o editar comentario" : "Añadir comentario"}
            </summary>
            {canEdit ? (
              <form ref={comForm} action={comAction} className="mt-1.5 flex flex-col gap-1.5">
                <input type="hidden" name="planId" value={planId} />
                <input type="hidden" name="tareaId" value={criterio.id} />
                <textarea
                  name="comentario"
                  value={comentario}
                  onChange={(e) => setComentario(e.target.value)}
                  onBlur={() => {
                    if (comentario !== original) comForm.current!.requestSubmit();
                  }}
                  rows={2}
                  placeholder="Comentario opcional…"
                  className={`${fieldControlClass} block w-full text-sm`}
                />
                <div className="flex items-center gap-2">
                  <SubmitButton variant="default" pendingText="Guardando…">Guardar</SubmitButton>
                  {comState?.ok ? <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Guardado</span> : null}
                  {comState && !comState.ok ? <span className="text-xs text-red-600 dark:text-red-400">{comState.error.message}</span> : null}
                </div>
              </form>
            ) : (
              <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-700 dark:text-zinc-300">{criterio.comentario ?? "Sin comentario."}</p>
            )}
          </details>
        </div>
      </div>
      {chkState && !chkState.ok ? <p className="pl-7 text-xs text-red-600 dark:text-red-400">{chkState.error.message}</p> : null}
    </div>
  );
}
