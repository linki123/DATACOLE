"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ClipboardCheck, CheckCircle2, CircleHelp } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { buttonClasses } from "@/components/ui/Button";
import { finalizarRevisionAction } from "@/modules/diagnosticos/actions/diagnostico-actions";

/**
 * Acción explícita "Finalizar revisión". Detecta cambios contra el último diagnóstico:
 *  - con cambios → finaliza el nuevo diagnóstico y registra la revisión;
 *  - sin cambios → pide confirmación y registra una revisión SIN_CAMBIOS (sin copiar el
 *    diagnóstico). En ambos casos el colegio cuenta una vez para la meta diaria.
 * Una revisión NUNCA se crea por abrir el diagnóstico ni por guardar borrador.
 */
export function FinalizarRevisionPanel({ id, yaContabilizadoHoy }: { id: string; yaContabilizadoHoy: boolean }) {
  const [state, action, isPending] = useActionState(finalizarRevisionAction, undefined);
  const exito = state?.ok === true;
  const requiereConfirmacion = state?.ok === false && state.requiereConfirmacion === true;
  const error = state?.ok === false && !state.requiereConfirmacion ? state.message : undefined;

  return (
    <section className="flex flex-col gap-3 border-t border-app-border pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-medium">Finalizar revisión</h2>
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${exito ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300" : "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"}`}>
          Revisión de hoy: {exito ? "Registrada" : "Pendiente"}
        </span>
      </div>

      {exito ? (
        <Alert variant="success">
          <span className="flex flex-wrap items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden /> {state.message}
            <Link href={`/colegios/${state.colegioId}`} className="font-medium underline">Volver al colegio</Link>
          </span>
        </Alert>
      ) : (
        <form action={action} className="flex flex-col gap-3">
          <input type="hidden" name="id" value={id} />
          <p className="text-sm text-muted">
            Guarda primero el borrador. Al finalizar la revisión se compara con el último diagnóstico finalizado: si hay
            cambios se finaliza un nuevo diagnóstico; si no, se registra la revisión sin cambios (sin crear una copia). En
            ambos casos el colegio cuenta una vez para tu meta de revisiones de hoy.
          </p>

          {yaContabilizadoHoy ? (
            <Alert variant="info">Este colegio ya fue contabilizado en la meta de hoy. Puedes registrar otra revisión: quedará en el historial sin volver a sumar a la meta.</Alert>
          ) : null}

          {requiereConfirmacion ? (
            <Alert variant="info">
              <div className="flex flex-col gap-2">
                <span className="flex items-center gap-2"><CircleHelp className="size-4 shrink-0" aria-hidden />{state.message}</span>
                <div>
                  <button type="submit" name="confirmarSinCambios" value="true" disabled={isPending} className={buttonClasses("primary", "sm")}>
                    {isPending ? "Registrando…" : "Sí, registrar sin cambios"}
                  </button>
                </div>
              </div>
            </Alert>
          ) : (
            <div className="flex items-center gap-3">
              <button type="submit" name="confirmarSinCambios" value="false" disabled={isPending} className={buttonClasses("primary")}>
                <ClipboardCheck className="size-4" aria-hidden /> {isPending ? "Registrando…" : "Finalizar revisión"}
              </button>
            </div>
          )}

          {error ? <Alert variant="error">{error}</Alert> : null}
        </form>
      )}
    </section>
  );
}
