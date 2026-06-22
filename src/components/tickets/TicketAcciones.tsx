"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import {
  asignarTicketAction,
  cambiarCategoriaTicketAction,
  cambiarPrioridadTicketAction,
  cancelarTicketAction,
  cerrarTicketAction,
  comentarTicketAction,
  iniciarTicketAction,
  reabrirTicketAction,
  resolverTicketAction,
} from "@/modules/tickets/actions/ticket-actions";
import type { EstadoTicket } from "@/modules/tickets/estados";
import type { ActionResult } from "@/types";

function errOf(s: ActionResult | undefined) {
  return s && !s.ok ? s.error.message : undefined;
}

export function TicketAcciones({
  id,
  estado,
  usuarios,
  categorias,
  prioridades,
  canGestionar,
  canCerrar,
}: {
  id: string;
  estado: EstadoTicket;
  usuarios: { id: string; name: string }[];
  categorias: { id: string; nombre: string }[];
  prioridades: { id: string; nombre: string }[];
  canGestionar: boolean;
  canCerrar: boolean;
}) {
  const [asignarState, asignarAction] = useActionState(asignarTicketAction, undefined);
  const [resolverState, resolverAction] = useActionState(resolverTicketAction, undefined);
  const [comentarState, comentarAction] = useActionState(comentarTicketAction, undefined);
  const [prioridadState, prioridadAction] = useActionState(cambiarPrioridadTicketAction, undefined);
  const [categoriaState, categoriaAction] = useActionState(cambiarCategoriaTicketAction, undefined);

  const abiertos: EstadoTicket[] = ["ABIERTO", "ASIGNADO", "EN_PROGRESO"];
  const terminal = estado === "CERRADO" || estado === "CANCELADO";

  return (
    <div className="flex flex-col gap-5">
      {/* Transiciones de estado */}
      <div className="flex flex-wrap items-center gap-2">
        {canGestionar && estado === "ASIGNADO" ? <ConfirmSubmit action={iniciarTicketAction} hidden={{ id }} label="Iniciar atención" variant="default" /> : null}
        {canCerrar && estado === "RESUELTO" ? <ConfirmSubmit action={cerrarTicketAction} hidden={{ id }} label="Cerrar" confirm={{ question: "¿Cerrar el ticket?", confirmLabel: "Sí, cerrar" }} /> : null}
        {canCerrar && estado === "RESUELTO" ? <ConfirmSubmit action={reabrirTicketAction} hidden={{ id }} label="Reabrir" variant="default" confirm={{ question: "¿Reabrir el ticket?", confirmLabel: "Sí, reabrir" }} /> : null}
        {canCerrar && abiertos.includes(estado) ? <ConfirmSubmit action={cancelarTicketAction} hidden={{ id }} label="Cancelar" variant="danger" confirm={{ question: "¿Cancelar el ticket?", confirmLabel: "Sí, cancelar" }} /> : null}
      </div>

      {/* Asignar / reasignar */}
      {canGestionar && (estado === "ABIERTO" || estado === "ASIGNADO" || estado === "EN_PROGRESO") ? (
        <form action={asignarAction} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="id" value={id} />
          <label className="text-xs">Responsable
            <select name="asignadoUserId" defaultValue="" className={`${fieldControlClass} block w-56`}>
              <option value="" disabled>Selecciona…</option>
              {usuarios.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </label>
          <SubmitButton variant="default" pendingText="…">Asignar</SubmitButton>
          {errOf(asignarState) ? <Alert variant="error">{errOf(asignarState)}</Alert> : null}
        </form>
      ) : null}

      {/* Resolver */}
      {canGestionar && estado === "EN_PROGRESO" ? (
        <form action={resolverAction} className="flex flex-col gap-2 rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
          <input type="hidden" name="id" value={id} />
          <label className="text-xs">Nota de resolución (obligatoria)<textarea name="nota" rows={2} className={`${fieldControlClass} block w-full`} /></label>
          <label className="text-xs">Evidencia (URL opcional)<input name="urlExterna" placeholder="https://…" className={`${fieldControlClass} block w-full`} /></label>
          <div><SubmitButton pendingText="Resolviendo…">Resolver</SubmitButton></div>
          {errOf(resolverState) ? <Alert variant="error">{errOf(resolverState)}</Alert> : null}
        </form>
      ) : null}

      {/* Cambiar prioridad / categoría */}
      {canGestionar && !terminal ? (
        <div className="flex flex-wrap gap-4">
          <form action={prioridadAction} className="flex items-end gap-2">
            <input type="hidden" name="id" value={id} />
            <label className="text-xs">Prioridad
              <select name="prioridadId" defaultValue="" className={`${fieldControlClass} block w-36`}>
                <option value="" disabled>Cambiar…</option>
                {prioridades.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
            </label>
            <SubmitButton variant="default" pendingText="…">Aplicar</SubmitButton>
          </form>
          <form action={categoriaAction} className="flex items-end gap-2">
            <input type="hidden" name="id" value={id} />
            <label className="text-xs">Categoría
              <select name="categoriaId" defaultValue="" className={`${fieldControlClass} block w-36`}>
                <option value="" disabled>Cambiar…</option>
                {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </label>
            <SubmitButton variant="default" pendingText="…">Aplicar</SubmitButton>
          </form>
        </div>
      ) : null}
      {errOf(prioridadState) ? <Alert variant="error">{errOf(prioridadState)}</Alert> : null}
      {errOf(categoriaState) ? <Alert variant="error">{errOf(categoriaState)}</Alert> : null}

      {/* Comentar */}
      {canGestionar && estado !== "CANCELADO" ? (
        <form action={comentarAction} className="flex flex-col gap-2">
          <input type="hidden" name="id" value={id} />
          <label className="text-xs">Comentario<textarea name="comentario" rows={2} className={`${fieldControlClass} block w-full`} /></label>
          <div><SubmitButton variant="default" pendingText="…">Comentar</SubmitButton></div>
          {errOf(comentarState) ? <Alert variant="error">{errOf(comentarState)}</Alert> : null}
        </form>
      ) : null}
    </div>
  );
}
