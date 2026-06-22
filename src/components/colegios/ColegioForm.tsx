"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { FormField, fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { EstadoOption } from "@/modules/configuracion/repositories/estado-repository";
import type { ActionResult } from "@/types";

type Defaults = {
  codigo?: string | null;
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
  /** Estado actual cuando ya no está entre los activos (para mostrarlo). */
  extraEstado?: { id: string; nombre: string } | null;
  submitLabel: string;
};

export function ColegioForm({ action, estados, id, defaults, extraEstado, submitLabel }: Props) {
  const [state, formAction] = useActionState<ActionResult | undefined, FormData>(action, undefined);
  const fe = state && !state.ok ? state.error.fieldErrors : undefined;
  const generalError = state && !state.ok && !fe ? state.error.message : undefined;
  const success = state?.ok === true;
  const showExtra = extraEstado && !estados.some((e) => e.id === extraEstado.id);

  return (
    <form action={formAction} className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
      {id ? <input type="hidden" name="id" value={id} /> : null}

      <FormField label="Código institucional" name="codigo" error={fe?.codigo?.[0]} hint="Identificador estable y único (opcional). Permite reimportar sin duplicar.">
        <input id="codigo" name="codigo" type="text" defaultValue={defaults?.codigo ?? ""} className={fieldControlClass} />
      </FormField>

      <FormField label="Nombre" name="nombre" error={fe?.nombre?.[0]}>
        <input id="nombre" name="nombre" type="text" required defaultValue={defaults?.nombre ?? ""} className={fieldControlClass} />
      </FormField>

      <FormField label="Estado" name="estadoId">
        <select id="estadoId" name="estadoId" defaultValue={defaults?.estadoId ?? ""} className={fieldControlClass}>
          <option value="">(Sin estado)</option>
          {showExtra ? <option value={extraEstado!.id}>{extraEstado!.nombre} (inactivo)</option> : null}
          {estados.map((e) => (
            <option key={e.id} value={e.id}>{e.nombre}</option>
          ))}
        </select>
      </FormField>

      <FormField label="URL de instancia" name="urlInstancia" error={fe?.urlInstancia?.[0]}>
        <input id="urlInstancia" name="urlInstancia" type="url" defaultValue={defaults?.urlInstancia ?? ""} className={fieldControlClass} />
      </FormField>
      <FormField label="Contacto principal" name="contactoPrincipal" error={fe?.contactoPrincipal?.[0]}>
        <input id="contactoPrincipal" name="contactoPrincipal" type="text" defaultValue={defaults?.contactoPrincipal ?? ""} className={fieldControlClass} />
      </FormField>
      <FormField label="Teléfono" name="telefono" error={fe?.telefono?.[0]}>
        <input id="telefono" name="telefono" type="text" defaultValue={defaults?.telefono ?? ""} className={fieldControlClass} />
      </FormField>
      <FormField label="Correo" name="email" error={fe?.email?.[0]}>
        <input id="email" name="email" type="email" defaultValue={defaults?.email ?? ""} className={fieldControlClass} />
      </FormField>
      <FormField label="Ciudad" name="ciudad" error={fe?.ciudad?.[0]}>
        <input id="ciudad" name="ciudad" type="text" defaultValue={defaults?.ciudad ?? ""} className={fieldControlClass} />
      </FormField>
      <FormField label="Distrito" name="distrito" error={fe?.distrito?.[0]}>
        <input id="distrito" name="distrito" type="text" defaultValue={defaults?.distrito ?? ""} className={fieldControlClass} />
      </FormField>

      <div className="sm:col-span-2">
        <FormField label="Observaciones" name="observaciones" error={fe?.observaciones?.[0]}>
          <textarea id="observaciones" name="observaciones" rows={3} defaultValue={defaults?.observaciones ?? ""} className={fieldControlClass} />
        </FormField>
      </div>

      {generalError ? (
        <div className="sm:col-span-2">
          <Alert variant="error">{generalError}</Alert>
        </div>
      ) : null}
      {success ? (
        <div className="sm:col-span-2">
          <Alert variant="success">Guardado.</Alert>
        </div>
      ) : null}

      <div className="sm:col-span-2">
        <SubmitButton pendingText="Guardando…">{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
