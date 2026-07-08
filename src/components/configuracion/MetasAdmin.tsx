"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { actualizarMetaAction, crearMetaAction, eliminarMetaAction } from "@/modules/metas/actions/meta-actions";
import type { MetaConfig } from "@/modules/metas/types";
import type { ActionResult } from "@/types";

type MetricaCat = { code: string; label: string; tipoSugerido: string; unidad: string; disponible: boolean };
const PERIODICIDADES = ["DIARIA", "SEMANAL", "MENSUAL"] as const;
const TIPOS = ["CANTIDAD", "RANGO", "PORCENTAJE", "CUMPLIMIENTO_BOOLEANO", "ENTREGABLE", "INDICADOR"] as const;
const ALCANCES = ["GLOBAL", "ROL", "EQUIPO", "ASESOR"] as const;

function Campos({ meta }: { meta?: MetaConfig }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label className="text-xs text-muted">Nombre
        <input name="nombre" required defaultValue={meta?.nombre ?? ""} className={`${fieldControlClass} mt-1 block w-full`} />
      </label>
      <label className="text-xs text-muted">Unidad
        <input name="unidad" defaultValue={meta?.unidad ?? ""} className={`${fieldControlClass} mt-1 block w-full`} />
      </label>
      <label className="text-xs text-muted sm:col-span-2">Descripción
        <input name="descripcion" defaultValue={meta?.descripcion ?? ""} className={`${fieldControlClass} mt-1 block w-full`} />
      </label>
      <label className="text-xs text-muted">Periodicidad
        <select name="periodicidad" defaultValue={meta?.periodicidad ?? "DIARIA"} className={`${fieldControlClass} mt-1 block w-full`}>
          {PERIODICIDADES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </label>
      <label className="text-xs text-muted">Tipo de medición
        <select name="tipoMedicion" defaultValue={meta?.tipoMedicion ?? "CANTIDAD"} className={`${fieldControlClass} mt-1 block w-full`}>
          {TIPOS.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </label>
      <label className="text-xs text-muted">Mínimo
        <input name="valorMinimo" type="number" step="0.01" defaultValue={meta?.valorMinimo ?? ""} className={`${fieldControlClass} mt-1 block w-full`} />
      </label>
      <label className="text-xs text-muted">Objetivo
        <input name="valorObjetivo" type="number" step="0.01" defaultValue={meta?.valorObjetivo ?? ""} className={`${fieldControlClass} mt-1 block w-full`} />
      </label>
      <label className="text-xs text-muted">Máximo
        <input name="valorMaximo" type="number" step="0.01" defaultValue={meta?.valorMaximo ?? ""} className={`${fieldControlClass} mt-1 block w-full`} />
      </label>
      <label className="text-xs text-muted">Orden
        <input name="orden" type="number" defaultValue={meta?.orden ?? 0} className={`${fieldControlClass} mt-1 block w-full`} />
      </label>
      <label className="text-xs text-muted">Alcance
        <select name="alcance" defaultValue={meta?.alcance ?? "ROL"} className={`${fieldControlClass} mt-1 block w-full`}>
          {ALCANCES.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
      </label>
      <label className="text-xs text-muted">Rol (si alcance ROL)
        <input name="rolCode" defaultValue={meta?.rolCode ?? "ASESOR"} className={`${fieldControlClass} mt-1 block w-full`} />
      </label>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="activa" value="on" defaultChecked={meta?.activa ?? true} /> Activa
      </label>
    </div>
  );
}

export function MetasAdmin({ metas, metricas }: { metas: MetaConfig[]; metricas: MetricaCat[] }) {
  const [state, action] = useActionState<ActionResult | undefined, FormData>(crearMetaAction, undefined);
  const ok = state?.ok === true;
  const err = state && !state.ok ? state.error.message : undefined;

  return (
    <div className="flex flex-col gap-6">
      <details className="surface-card p-4">
        <summary className="cursor-pointer text-sm font-semibold">Nueva meta</summary>
        <form action={action} className="mt-3 flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs text-muted">Código estable
              <input name="code" required placeholder="REUNIONES_AGENDADAS" className={`${fieldControlClass} mt-1 block w-full font-mono`} />
            </label>
            <label className="text-xs text-muted">Métrica (fuente)
              <select name="metricaCode" required className={`${fieldControlClass} mt-1 block w-full`}>
                {metricas.map((m) => (
                  <option key={m.code} value={m.code}>{m.label} {m.disponible ? "" : "· (en construcción)"}</option>
                ))}
              </select>
            </label>
          </div>
          <Campos />
          <div><SubmitButton pendingText="Creando…">Crear meta</SubmitButton></div>
          {ok ? <Alert variant="success">Meta creada.</Alert> : null}
          {err ? <Alert variant="error">{err}</Alert> : null}
        </form>
      </details>

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-muted">Metas configuradas ({metas.length})</h3>
        {metas.length === 0 ? <p className="text-sm text-muted">Aún no hay metas. Crea la primera arriba o ejecuta el seed.</p> : null}
        {metas.map((meta) => (
          <details key={meta.id} className="surface-card p-3">
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-2">
                <span className="font-mono text-xs text-muted">{meta.code}</span>
                <span className="font-medium">{meta.nombre}</span>
              </span>
              <span className="flex items-center gap-2 text-xs text-muted">
                {meta.periodicidad} · {meta.tipoMedicion} {meta.activa ? "" : "· inactiva"}
              </span>
            </summary>
            <MetaEditForm meta={meta} />
          </details>
        ))}
      </div>
    </div>
  );
}

function MetaEditForm({ meta }: { meta: MetaConfig }) {
  const [state, action] = useActionState<ActionResult | undefined, FormData>(actualizarMetaAction, undefined);
  const ok = state?.ok === true;
  const err = state && !state.ok ? state.error.message : undefined;
  return (
    <form action={action} className="mt-3 flex flex-col gap-3">
      <input type="hidden" name="id" value={meta.id} />
      <Campos meta={meta} />
      <div className="flex items-center gap-2">
        <SubmitButton pendingText="Guardando…">Guardar</SubmitButton>
        <ConfirmSubmit action={eliminarMetaAction} hidden={{ id: meta.id }} label="Eliminar" variant="danger" confirm={{ question: "¿Eliminar esta meta? (no afecta snapshots históricos)", confirmLabel: "Sí, eliminar" }} />
        {ok ? <Alert variant="success">Guardado.</Alert> : null}
        {err ? <Alert variant="error">{err}</Alert> : null}
      </div>
    </form>
  );
}
