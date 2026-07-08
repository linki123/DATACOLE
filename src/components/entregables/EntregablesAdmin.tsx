"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { EmptyState } from "@/components/ui/EmptyState";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { actualizarEntregableAction, crearEntregableAction, eliminarEntregableAction } from "@/modules/entregables/actions/entregable-actions";
import type { EntregableListItem } from "@/modules/entregables/services/entregable-service";
import type { ActionResult } from "@/types";

const TIPOS = ["VIDEO", "MANUAL", "GUIA", "REPORTE", "OTRO"] as const;
const ESTADOS = ["BORRADOR", "PUBLICADO", "ARCHIVADO"] as const;
type Opcion = { id: string; nombre: string };

function Campos({ item, modulos, colegios }: { item?: EntregableListItem; modulos: Opcion[]; colegios: Opcion[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label className="text-xs text-muted">Tipo
        <select name="tipo" defaultValue={item?.tipo ?? "VIDEO"} className={`${fieldControlClass} mt-1 block w-full`}>
          {TIPOS.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </label>
      <label className="text-xs text-muted">Estado
        <select name="estado" defaultValue={item?.estado ?? "PUBLICADO"} className={`${fieldControlClass} mt-1 block w-full`}>
          {ESTADOS.map((e) => <option key={e} value={e}>{e}</option>)}
        </select>
      </label>
      <label className="text-xs text-muted sm:col-span-2">Título
        <input name="titulo" required defaultValue={item?.titulo ?? ""} className={`${fieldControlClass} mt-1 block w-full`} />
      </label>
      <label className="text-xs text-muted sm:col-span-2">Descripción
        <input name="descripcion" defaultValue={item?.descripcion ?? ""} className={`${fieldControlClass} mt-1 block w-full`} />
      </label>
      <label className="text-xs text-muted">Enlace o archivo (URL)
        <input name="url" type="url" placeholder="https://…" className={`${fieldControlClass} mt-1 block w-full`} />
      </label>
      <label className="text-xs text-muted">Evidencia (URL)
        <input name="evidenciaUrl" type="url" placeholder="https://…" className={`${fieldControlClass} mt-1 block w-full`} />
      </label>
      <label className="text-xs text-muted">Módulo relacionado
        <select name="moduloId" defaultValue={undefined} className={`${fieldControlClass} mt-1 block w-full`}>
          <option value="">(ninguno)</option>
          {modulos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
        </select>
      </label>
      <label className="text-xs text-muted">Colegio relacionado
        <select name="colegioId" defaultValue={undefined} className={`${fieldControlClass} mt-1 block w-full`}>
          <option value="">(ninguno)</option>
          {colegios.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </label>
    </div>
  );
}

function EditForm({ item, modulos, colegios }: { item: EntregableListItem; modulos: Opcion[]; colegios: Opcion[] }) {
  const [state, action] = useActionState<ActionResult | undefined, FormData>(actualizarEntregableAction, undefined);
  const ok = state?.ok === true;
  const err = state && !state.ok ? state.error.message : undefined;
  return (
    <form action={action} className="mt-3 flex flex-col gap-3">
      <input type="hidden" name="id" value={item.id} />
      <Campos item={item} modulos={modulos} colegios={colegios} />
      <div className="flex items-center gap-2">
        <SubmitButton pendingText="Guardando…">Guardar</SubmitButton>
        <ConfirmSubmit action={eliminarEntregableAction} hidden={{ id: item.id }} label="Eliminar" variant="danger" confirm={{ question: "¿Eliminar este entregable?", confirmLabel: "Sí, eliminar" }} />
        {ok ? <Alert variant="success">Guardado.</Alert> : null}
        {err ? <Alert variant="error">{err}</Alert> : null}
      </div>
    </form>
  );
}

export function EntregablesAdmin({ items, modulos, colegios }: { items: EntregableListItem[]; modulos: Opcion[]; colegios: Opcion[] }) {
  const [state, action] = useActionState<ActionResult | undefined, FormData>(crearEntregableAction, undefined);
  const ok = state?.ok === true;
  const err = state && !state.ok ? state.error.message : undefined;

  return (
    <div className="flex flex-col gap-6">
      <details className="surface-card p-4">
        <summary className="cursor-pointer text-sm font-semibold">Nuevo entregable</summary>
        <form action={action} className="mt-3 flex flex-col gap-3">
          <Campos modulos={modulos} colegios={colegios} />
          <div><SubmitButton pendingText="Creando…">Crear entregable</SubmitButton></div>
          {ok ? <Alert variant="success">Entregable creado.</Alert> : null}
          {err ? <Alert variant="error">{err}</Alert> : null}
        </form>
      </details>

      {items.length === 0 ? (
        <EmptyState title="Sin entregables" description="Registra tus videos, manuales y guías. Cada creación o actualización real cuenta para tus metas semanales." />
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((it) => (
            <details key={it.id} className="surface-card p-3">
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm">
                <span className="flex items-center gap-2">
                  <span className="rounded-full border border-primary-200 bg-primary-50 px-2 py-0.5 text-xs font-medium text-primary-700 dark:border-primary-900/50 dark:bg-primary-900/30 dark:text-primary-200">{it.tipo}</span>
                  <span className="font-medium">{it.titulo}</span>
                </span>
                <span className="text-xs text-muted">{it.autorNombre ?? "—"} · {it.createdAt.toLocaleDateString("es")} · {it.revisiones} rev.</span>
              </summary>
              <EditForm item={it} modulos={modulos} colegios={colegios} />
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
