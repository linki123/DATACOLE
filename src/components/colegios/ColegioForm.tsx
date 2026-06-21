"use client";

import { useActionState } from "react";
import type { EstadoOption } from "@/modules/configuracion/repositories/estado-repository";
import type { ActionResult } from "@/types";

const inputClass =
  "rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

type Defaults = {
  nombre?: string;
  urlInstancia?: string | null;
  estadoId?: string | null;
  contactoPrincipal?: string | null;
  telefono?: string | null;
  email?: string | null;
  ciudad?: string | null;
  distrito?: string | null;
  observaciones?: string | null;
};

type Props = {
  action: (state: ActionResult | undefined, formData: FormData) => Promise<ActionResult>;
  estados: EstadoOption[];
  id?: string;
  defaults?: Defaults;
  /** Estado actual del colegio cuando ya no está entre los activos (para mostrarlo). */
  extraEstado?: { id: string; nombre: string } | null;
  submitLabel: string;
};

function Field({
  label,
  name,
  defaultValue,
  type = "text",
  error,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  type?: string;
  error?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name} className="text-sm font-medium">{label}</label>
      <input id={name} name={name} type={type} defaultValue={defaultValue} className={inputClass} />
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}

export function ColegioForm({ action, estados, id, defaults, extraEstado, submitLabel }: Props) {
  const [state, formAction, isPending] = useActionState<ActionResult | undefined, FormData>(
    action,
    undefined,
  );
  const fieldErrors = state && !state.ok ? state.error.fieldErrors : undefined;
  const generalError = state && !state.ok && !fieldErrors ? state.error.message : undefined;
  const success = state?.ok === true;
  const showExtra = extraEstado && !estados.some((e) => e.id === extraEstado.id);

  return (
    <form action={formAction} className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
      {id ? <input type="hidden" name="id" value={id} /> : null}

      <div className="sm:col-span-2">
        <Field label="Nombre" name="nombre" defaultValue={defaults?.nombre} error={fieldErrors?.nombre?.[0]} />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="estadoId" className="text-sm font-medium">Estado</label>
        <select id="estadoId" name="estadoId" defaultValue={defaults?.estadoId ?? ""} className={inputClass}>
          <option value="">(Sin estado)</option>
          {showExtra ? (
            <option value={extraEstado!.id}>{extraEstado!.nombre} (inactivo)</option>
          ) : null}
          {estados.map((e) => (
            <option key={e.id} value={e.id}>{e.nombre}</option>
          ))}
        </select>
      </div>

      <Field label="URL de instancia" name="urlInstancia" type="url" defaultValue={defaults?.urlInstancia ?? ""} error={fieldErrors?.urlInstancia?.[0]} />
      <Field label="Contacto principal" name="contactoPrincipal" defaultValue={defaults?.contactoPrincipal ?? ""} error={fieldErrors?.contactoPrincipal?.[0]} />
      <Field label="Teléfono" name="telefono" defaultValue={defaults?.telefono ?? ""} error={fieldErrors?.telefono?.[0]} />
      <Field label="Correo" name="email" type="email" defaultValue={defaults?.email ?? ""} error={fieldErrors?.email?.[0]} />
      <Field label="Ciudad" name="ciudad" defaultValue={defaults?.ciudad ?? ""} error={fieldErrors?.ciudad?.[0]} />
      <Field label="Distrito" name="distrito" defaultValue={defaults?.distrito ?? ""} error={fieldErrors?.distrito?.[0]} />

      <div className="flex flex-col gap-1 sm:col-span-2">
        <label htmlFor="observaciones" className="text-sm font-medium">Observaciones</label>
        <textarea id="observaciones" name="observaciones" rows={3} defaultValue={defaults?.observaciones ?? ""} className={inputClass} />
      </div>

      {generalError ? <p role="alert" className="text-sm text-red-600 sm:col-span-2">{generalError}</p> : null}
      {success ? <p className="text-sm text-green-600 sm:col-span-2">Guardado.</p> : null}

      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {isPending ? "Guardando…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
