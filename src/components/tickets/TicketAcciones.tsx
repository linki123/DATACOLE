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
  retirarAsignacionAction,
  tomarTicketAction,
} from "@/modules/tickets/actions/ticket-actions";
import type { EstadoTicket } from "@/modules/tickets/estados";
import type { ActionResult } from "@/types";

function errOf(s: ActionResult | undefined) {
  return s && !s.ok ? s.error.message : undefined;
}

export function TicketAcciones({
  id,
  estado,
  asignadoUserId,
  usuarios,
  categorias,
  prioridades,
  canGestionar,
  canAsignar,
  canCerrar,
}: {
  id: string;
  estado: EstadoTicket;
  asignadoUserId: string | null;
  usuarios: { id: string; name: string }[];
  categorias: { id: string; nombre: string }[];
  prioridades: { id: string; nombre: string }[];
  canGestionar: boolean;
  canAsignar: boolean;
  canCerrar: boolean;
}) {
  const [asignarState, asignarAction] = useActionState(asignarTicketAction, undefined);
  const [resolverState, resolverAction] = useActionState(resolverTicketAction, undefined);
  const [comentarState, comentarAction] = useActionState(comentarTicketAction, undefined);
  const [prioridadState, prioridadAction] = useActionState(cambiarPrioridadTicketAction, undefined);
  const [categoriaState, categoriaAction] = useActionState(cambiarCategoriaTicketAction, undefined);
  const [reabrirState, reabrirAction] = useActionState(reabrirTicketAction, undefined);

  const abiertos: EstadoTicket[] = ["ABIERTO", "ASIGNADO", "EN_PROGRESO"];
  const soloLectura = estado === "RESUELTO" || estado === "CERRADO" || estado === "CANCELADO";
  const operable = canGestionar && !soloLectura;
  const puedeTomar = canGestionar && estado === "ABIERTO" && !asignadoUserId;

  return (
    <div className="flex flex-col gap-5">
      {/* Transiciones de estado */}
      <div className="flex flex-wrap items-center gap-2">
        {puedeTomar ? <ConfirmSubmit action={tomarTicketAction} hidden={{ id }} label="Tomar ticket" variant="default" /> : null}
        {canGestionar && estado === "ASIGNADO" ? <ConfirmSubmit action={iniciarTicketAction} hidden={{ id }} label="Iniciar atención" variant="default" /> : null}
        {canCerrar && estado === "RESUELTO" ? <ConfirmSubmit action={cerrarTicketAction} hidden={{ id }} label="Cerrar" confirm={{ question: "¿Cerrar el ticket?", confirmLabel: "Sí, cerrar" }} /> : null}
        {canCerrar && abiertos.includes(estado) ? <ConfirmSubmit action={cancelarTicketAction} hidden={{ id }} label="Cancelar" variant="danger" confirm={{ question: "¿Cancelar el ticket?", confirmLabel: "Sí, cancelar" }} /> : null}
      </div>

      {/* Reapertura administrativa (jefatura, con motivo obligatorio) */}
      {canCerrar && estado === "RESUELTO" ? (
        <form action={reabrirAction} className="flex flex-col gap-2 rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
          <input type="hidden" name="id" value={id} />
          <label className="text-xs">Motivo de reapertura (obligatorio)<textarea name="motivo" rows={2} className={`${fieldControlClass} block w-full`} /></label>
          <div><SubmitButton variant="default" pendingText="Reabriendo…">Reabrir ticket</SubmitButton></div>
          {errOf(reabrirState) ? <Alert variant="error">{errOf(reabrirState)}</Alert> : null}
        </form>
      ) : null}

      {/* Asignar / reasignar / retirar — SOLO jefatura (tickets.asignar) */}
      {canAsignar && (estado === "ABIERTO" || estado === "ASIGNADO" || estado === "EN_PROGRESO") ? (
        <form action={asignarAction} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="id" value={id} />
          <label className="text-xs">Responsable
            <select name="asignadoUserId" defaultValue="" className={`${fieldControlClass} block w-56`}>
              <option value="" disabled>Selecciona…</option>
              {usuarios.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </label>
          <SubmitButton variant="default" pendingText="…">{asignadoUserId ? "Reasignar" : "Asignar"}</SubmitButton>
          {asignadoUserId ? <ConfirmSubmit action={retirarAsignacionAction} hidden={{ id }} label="Retirar responsable" variant="danger" confirm={{ question: "¿Retirar el responsable?", confirmLabel: "Sí, retirar" }} /> : null}
          {errOf(asignarState) ? <Alert variant="error">{errOf(asignarState)}</Alert> : null}
        </form>
      ) : null}

      {/* Resolver (operación; el responsable trabaja su ticket) */}
      {operable && estado === "EN_PROGRESO" ? (
        <form action={resolverAction} className="flex flex-col gap-2 rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
          <input type="hidden" name="id" value={id} />
          <label className="text-xs">Nota de resolución (obligatoria)<textarea name="nota" rows={2} className={`${fieldControlClass} block w-full`} /></label>
          <label className="text-xs">Evidencia (URL opcional)<input name="urlExterna" placeholder="https://…" className={`${fieldControlClass} block w-full`} /></label>
          <div><SubmitButton pendingText="Resolviendo…">Resolver</SubmitButton></div>
          {errOf(resolverState) ? <Alert variant="error">{errOf(resolverState)}</Alert> : null}
        </form>
      ) : null}

      {/* Cambiar prioridad / categoría (solo en tickets operables) */}
      {operable ? (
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

      {/* Comentar (no permitido en RESUELTO/CERRADO/CANCELADO) */}
      {operable ? (
        <form action={comentarAction} className="flex flex-col gap-2">
          <input type="hidden" name="id" value={id} />
          <label className="text-xs">Comentario<textarea name="comentario" rows={2} className={`${fieldControlClass} block w-full`} /></label>
          <div><SubmitButton variant="default" pendingText="…">Comentar</SubmitButton></div>
          {errOf(comentarState) ? <Alert variant="error">{errOf(comentarState)}</Alert> : null}
        </form>
      ) : null}

      {/* Aviso de solo lectura para usuarios sin acciones administrativas */}
      {soloLectura && !canCerrar && !canAsignar ? (
        <p className="text-sm text-zinc-500">Este ticket está en modo de solo lectura.</p>
      ) : null}
    </div>
  );
}
