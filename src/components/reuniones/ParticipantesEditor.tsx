"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import {
  agregarParticipanteContactoAction,
  agregarParticipanteUsuarioAction,
  quitarParticipanteContactoAction,
  quitarParticipanteUsuarioAction,
} from "@/modules/reuniones/actions/reunion-actions";
import type { ParticipanteContacto, ParticipanteUsuario } from "@/modules/reuniones/types";

export function ParticipantesEditor({
  reunionId,
  editable,
  usuarios,
  contactos,
  participantesUsuarios,
  participantesContactos,
}: {
  reunionId: string;
  editable: boolean;
  usuarios: { id: string; name: string }[];
  contactos: { id: string; nombre: string }[];
  participantesUsuarios: ParticipanteUsuario[];
  participantesContactos: ParticipanteContacto[];
}) {
  const [uState, uAction] = useActionState(agregarParticipanteUsuarioAction, undefined);
  const [cState, cAction] = useActionState(agregarParticipanteContactoAction, undefined);
  const uErr = uState && !uState.ok ? uState.error.message : undefined;
  const cErr = cState && !cState.ok ? cState.error.message : undefined;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Usuarios</h3>
        <ul className="flex flex-col gap-1">
          {participantesUsuarios.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
              <span>{p.nombre}{p.activo ? "" : " (inactivo)"}</span>
              {editable ? <ConfirmSubmit action={quitarParticipanteUsuarioAction} hidden={{ participanteId: p.id, reunionId }} label="Quitar" variant="danger" /> : null}
            </li>
          ))}
          {participantesUsuarios.length === 0 ? <li className="text-xs text-zinc-500">Sin usuarios.</li> : null}
        </ul>
        {editable ? (
          <form action={uAction} className="flex items-end gap-2">
            <input type="hidden" name="reunionId" value={reunionId} />
            <select name="userId" defaultValue="" className={`${fieldControlClass} w-full`}>
              <option value="" disabled>Agregar usuario…</option>
              {usuarios.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
            <SubmitButton variant="default" pendingText="…">Agregar</SubmitButton>
          </form>
        ) : null}
        {uErr ? <Alert variant="error">{uErr}</Alert> : null}
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Contactos</h3>
        <ul className="flex flex-col gap-1">
          {participantesContactos.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
              <span>{p.nombre}</span>
              {editable ? <ConfirmSubmit action={quitarParticipanteContactoAction} hidden={{ participanteId: p.id, reunionId }} label="Quitar" variant="danger" /> : null}
            </li>
          ))}
          {participantesContactos.length === 0 ? <li className="text-xs text-zinc-500">Sin contactos.</li> : null}
        </ul>
        {editable && contactos.length > 0 ? (
          <form action={cAction} className="flex items-end gap-2">
            <input type="hidden" name="reunionId" value={reunionId} />
            <select name="contactoId" defaultValue="" className={`${fieldControlClass} w-full`}>
              <option value="" disabled>Agregar contacto…</option>
              {contactos.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
            <SubmitButton variant="default" pendingText="…">Agregar</SubmitButton>
          </form>
        ) : null}
        {cErr ? <Alert variant="error">{cErr}</Alert> : null}
      </div>
    </div>
  );
}
