"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import {
  actualizarAcuerdoAction,
  cambiarEstadoAcuerdoAction,
  crearAcuerdoAction,
  eliminarAcuerdoAction,
} from "@/modules/acuerdos/actions/acuerdo-actions";
import type { AcuerdoEnReunion } from "@/modules/reuniones/types";
import type { ActionResult } from "@/types";

type Usuario = { id: string; name: string };
const ESTADO_LABEL: Record<string, string> = { PENDIENTE: "Pendiente", EN_PROGRESO: "En progreso", CUMPLIDO: "Cumplido", CANCELADO: "Cancelado" };
const TRANS: Record<string, { estado: string; label: string }[]> = {
  PENDIENTE: [{ estado: "EN_PROGRESO", label: "Iniciar" }, { estado: "CANCELADO", label: "Cancelar" }],
  EN_PROGRESO: [{ estado: "CUMPLIDO", label: "Cumplir" }, { estado: "CANCELADO", label: "Cancelar" }],
  CUMPLIDO: [],
  CANCELADO: [],
};

function errOf(s: ActionResult | undefined) {
  return s && !s.ok ? s.error.message : undefined;
}

function Campos({ a, usuarios }: { a?: AcuerdoEnReunion; usuarios: Usuario[] }) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <label className="text-xs sm:col-span-2">Descripción<textarea name="descripcion" defaultValue={a?.descripcion ?? ""} rows={2} className={`${fieldControlClass} block w-full`} /></label>
      <label className="text-xs">Responsable
        <select name="responsableUserId" defaultValue={a?.responsableUserId ?? ""} className={`${fieldControlClass} block w-full`}>
          <option value="">Sin responsable</option>
          {usuarios.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </label>
      <label className="text-xs">Fecha límite<input name="fechaLimite" type="date" defaultValue={a?.fechaLimite ? new Date(a.fechaLimite).toISOString().slice(0, 10) : ""} className={`${fieldControlClass} block w-full`} /></label>
      <label className="flex items-center gap-1 text-sm sm:col-span-2"><input type="checkbox" name="requiereTicket" defaultChecked={a?.requiereTicket ?? false} /> Requiere ticket</label>
    </div>
  );
}

function AcuerdoRow({ reunionId, a, usuarios }: { reunionId: string; a: AcuerdoEnReunion; usuarios: Usuario[] }) {
  const [state, action] = useActionState(actualizarAcuerdoAction, undefined);
  const err = errOf(state);
  const terminal = a.estado === "CUMPLIDO" || a.estado === "CANCELADO";
  return (
    <li className="flex flex-col gap-2 rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-medium">{a.descripcion}</span>
        <span className="flex items-center gap-2 text-xs text-zinc-500">
          {ESTADO_LABEL[a.estado]}{a.responsableNombre ? ` · ${a.responsableNombre}` : ""}{a.requiereTicket ? " · requiere ticket" : ""}
          {a.ticketId ? <a href={`/tickets/${a.ticketId}`} className="underline">ticket</a> : null}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {TRANS[a.estado].map((t) => (
          <ConfirmSubmit key={t.estado} action={cambiarEstadoAcuerdoAction} hidden={{ id: a.id, reunionId, estado: t.estado }} label={t.label} variant={t.estado === "CANCELADO" ? "danger" : "default"} />
        ))}
        {!terminal ? (
          <ConfirmSubmit action={eliminarAcuerdoAction} hidden={{ id: a.id, reunionId }} label="Eliminar" variant="danger" confirm={{ question: "¿Eliminar acuerdo?", confirmLabel: "Sí" }} />
        ) : null}
      </div>
      {!terminal ? (
        <details className="rounded-md bg-zinc-50 p-2 dark:bg-zinc-900/40">
          <summary className="cursor-pointer text-xs font-medium">Editar acuerdo</summary>
          <form action={action} className="mt-2 flex flex-col gap-2">
            <input type="hidden" name="id" value={a.id} />
            <input type="hidden" name="reunionId" value={reunionId} />
            <Campos a={a} usuarios={usuarios} />
            <div><SubmitButton variant="default" pendingText="Guardando…">Guardar</SubmitButton></div>
            {err ? <Alert variant="error">{err}</Alert> : null}
          </form>
        </details>
      ) : null}
    </li>
  );
}

export function AcuerdosEditor({
  reunionId,
  acuerdos,
  usuarios,
  canGestionar,
}: {
  reunionId: string;
  acuerdos: AcuerdoEnReunion[];
  usuarios: Usuario[];
  canGestionar: boolean;
}) {
  const [createState, createAction] = useActionState(crearAcuerdoAction, undefined);
  const createErr = errOf(createState);
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-2">
        {acuerdos.map((a) => <AcuerdoRow key={a.id} reunionId={reunionId} a={a} usuarios={usuarios} />)}
        {acuerdos.length === 0 ? <li className="text-sm text-zinc-500">Sin acuerdos.</li> : null}
      </ul>
      {canGestionar ? (
        <details className="rounded-md border border-dashed border-zinc-300 p-3 dark:border-zinc-700">
          <summary className="cursor-pointer text-sm font-medium">Agregar acuerdo</summary>
          <form action={createAction} className="mt-3 flex flex-col gap-2">
            <input type="hidden" name="reunionId" value={reunionId} />
            <Campos usuarios={usuarios} />
            <div><SubmitButton pendingText="Creando…">Crear acuerdo</SubmitButton></div>
            {createErr ? <Alert variant="error">{createErr}</Alert> : null}
          </form>
        </details>
      ) : null}
    </div>
  );
}
