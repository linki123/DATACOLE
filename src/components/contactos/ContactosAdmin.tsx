"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { fieldControlClass } from "@/components/ui/FormField";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SubmitButton } from "@/components/ui/SubmitButton";
import {
  actualizarContactoAction,
  crearContactoAction,
  eliminarContactoAction,
} from "@/modules/contactos/actions/contacto-actions";
import type { ContactoListItem } from "@/modules/contactos/types";
import type { ActionResult } from "@/types";

type Tipo = { id: string; nombre: string };

function errOf(s: ActionResult | undefined) {
  return s && !s.ok ? s.error.message : undefined;
}

function Campos({ c, tipos }: { c?: ContactoListItem; tipos: Tipo[] }) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <label className="text-xs">Nombres<input name="nombres" defaultValue={c?.nombres ?? ""} className={`${fieldControlClass} block w-full`} /></label>
      <label className="text-xs">Apellidos<input name="apellidos" defaultValue={c?.apellidos ?? ""} className={`${fieldControlClass} block w-full`} /></label>
      <label className="text-xs">Cargo<input name="cargo" defaultValue={c?.cargo ?? ""} className={`${fieldControlClass} block w-full`} /></label>
      <label className="text-xs">Tipo
        <select name="tipoContactoId" defaultValue={c?.tipoContactoId ?? ""} className={`${fieldControlClass} block w-full`}>
          <option value="">Sin tipo</option>
          {tipos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
        </select>
      </label>
      <label className="text-xs">Teléfono<input name="telefono" defaultValue={c?.telefono ?? ""} className={`${fieldControlClass} block w-full`} /></label>
      <label className="text-xs">Correo<input name="email" type="email" defaultValue={c?.email ?? ""} className={`${fieldControlClass} block w-full`} /></label>
      <label className="text-xs sm:col-span-2">Observaciones<textarea name="observaciones" defaultValue={c?.observaciones ?? ""} rows={2} className={`${fieldControlClass} block w-full`} /></label>
      <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="esPrincipal" defaultChecked={c?.esPrincipal ?? false} /> Principal</label>
      <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="activo" defaultChecked={c?.activo ?? true} /> Activo</label>
    </div>
  );
}

function ContactoRow({ colegioId, c, tipos }: { colegioId: string; c: ContactoListItem; tipos: Tipo[] }) {
  const [state, action] = useActionState(actualizarContactoAction, undefined);
  const err = errOf(state);
  return (
    <details className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-medium">{c.nombres} {c.apellidos}{c.cargo ? ` · ${c.cargo}` : ""}</span>
        <span className="flex items-center gap-2 text-xs">{c.esPrincipal ? <span className="rounded-full bg-sky-100 px-2 py-0.5 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300">Principal</span> : null}<StatusBadge active={c.activo} /></span>
      </summary>
      <form action={action} className="mt-3 flex flex-col gap-2">
        <input type="hidden" name="id" value={c.id} />
        <input type="hidden" name="colegioId" value={colegioId} />
        <Campos c={c} tipos={tipos} />
        <div className="flex items-center gap-3">
          <SubmitButton variant="default" pendingText="Guardando…">Guardar</SubmitButton>
          <ConfirmSubmit action={eliminarContactoAction} hidden={{ id: c.id, colegioId }} label="Eliminar" variant="danger" confirm={{ question: "¿Eliminar contacto?", confirmLabel: "Sí" }} />
        </div>
        {err ? <Alert variant="error">{err}</Alert> : null}
      </form>
    </details>
  );
}

function CrearContacto({ colegioId, tipos }: { colegioId: string; tipos: Tipo[] }) {
  const [state, action] = useActionState(crearContactoAction, undefined);
  const err = errOf(state);
  return (
    <details className="rounded-md border border-dashed border-zinc-300 p-3 dark:border-zinc-700">
      <summary className="cursor-pointer text-sm font-medium">Agregar contacto</summary>
      <form action={action} className="mt-3 flex flex-col gap-2">
        <input type="hidden" name="colegioId" value={colegioId} />
        <Campos tipos={tipos} />
        <div><SubmitButton pendingText="Creando…">Crear contacto</SubmitButton></div>
        {err ? <Alert variant="error">{err}</Alert> : null}
      </form>
    </details>
  );
}

export function ContactosAdmin({
  colegioId,
  contactos,
  tipos,
  canGestionar,
}: {
  colegioId: string;
  contactos: ContactoListItem[];
  tipos: Tipo[];
  canGestionar: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      {contactos.length === 0 ? <p className="text-sm text-zinc-500">Sin contactos.</p> : null}
      {canGestionar
        ? contactos.map((c) => <ContactoRow key={c.id} colegioId={colegioId} c={c} tipos={tipos} />)
        : contactos.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-800">
              <span>{c.nombres} {c.apellidos}{c.cargo ? ` · ${c.cargo}` : ""}{c.email ? ` · ${c.email}` : ""}</span>
              <span className="flex items-center gap-2">{c.esPrincipal ? <span className="text-xs text-sky-700">Principal</span> : null}<StatusBadge active={c.activo} /></span>
            </div>
          ))}
      {canGestionar ? <CrearContacto colegioId={colegioId} tipos={tipos} /> : null}
    </div>
  );
}
