"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import {
  createCategoriaAction,
  createPrioridadAction,
  createSlaAction,
  deleteCategoriaAction,
  deletePrioridadAction,
  deleteSlaAction,
  updateCategoriaAction,
  updatePrioridadAction,
  updateSlaAction,
} from "@/modules/configuracion/actions/ticket-config-actions";
import type { CategoriaRow, PrioridadRow, SlaPolicyRow } from "@/modules/configuracion/repositories/ticket-config-repository";
import type { ActionResult } from "@/types";

function errOf(s: ActionResult | undefined) {
  return s && !s.ok ? s.error.message : undefined;
}

// ---- Categorías ----
function CategoriaItem({ row }: { row: CategoriaRow }) {
  const [state, action] = useActionState(updateCategoriaAction, undefined);
  return (
    <li className="flex flex-col gap-1 rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
      <form action={action} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="id" value={row.id} />
        <span className="rounded bg-zinc-100 px-2 py-1 font-mono text-xs dark:bg-zinc-800">{row.code}</span>
        <label className="text-xs">Nombre<input name="nombre" defaultValue={row.nombre} className={`${fieldControlClass} block w-44`} /></label>
        <label className="text-xs">Orden<input name="orden" type="number" defaultValue={row.orden} className={`${fieldControlClass} block w-20`} /></label>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="activo" defaultChecked={row.activo} /> Activo</label>
        <SubmitButton variant="default" pendingText="…">Guardar</SubmitButton>
      </form>
      <ConfirmSubmit action={deleteCategoriaAction} hidden={{ id: row.id }} label="Eliminar" variant="danger" confirm={{ question: "¿Eliminar categoría?", confirmLabel: "Sí" }} />
      {errOf(state) ? <Alert variant="error">{errOf(state)}</Alert> : null}
    </li>
  );
}
export function CategoriasTicketAdmin({ rows }: { rows: CategoriaRow[] }) {
  const [cs, ca] = useActionState(createCategoriaAction, undefined);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Categorías de ticket</h2>
      <ul className="flex flex-col gap-2">{rows.map((r) => <CategoriaItem key={r.id} row={r} />)}</ul>
      <form action={ca} className="flex flex-wrap items-end gap-2 rounded-md border border-dashed border-zinc-300 p-3 dark:border-zinc-700">
        <label className="text-xs">Código<input name="code" placeholder="SOPORTE" className={`${fieldControlClass} block w-40`} /></label>
        <label className="text-xs">Nombre<input name="nombre" className={`${fieldControlClass} block w-44`} /></label>
        <label className="text-xs">Orden<input name="orden" type="number" defaultValue={0} className={`${fieldControlClass} block w-20`} /></label>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="activo" defaultChecked /> Activo</label>
        <SubmitButton pendingText="Creando…">Agregar categoría</SubmitButton>
      </form>
      {errOf(cs) ? <Alert variant="error">{errOf(cs)}</Alert> : null}
    </section>
  );
}

// ---- Prioridades ----
function PrioridadItem({ row }: { row: PrioridadRow }) {
  const [state, action] = useActionState(updatePrioridadAction, undefined);
  return (
    <li className="flex flex-col gap-1 rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
      <form action={action} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="id" value={row.id} />
        <span className="rounded bg-zinc-100 px-2 py-1 font-mono text-xs dark:bg-zinc-800">{row.code}</span>
        <label className="text-xs">Nombre<input name="nombre" defaultValue={row.nombre} className={`${fieldControlClass} block w-40`} /></label>
        <label className="text-xs">Nivel<input name="nivel" type="number" defaultValue={row.nivel} className={`${fieldControlClass} block w-20`} /></label>
        <label className="text-xs">Orden<input name="orden" type="number" defaultValue={row.orden} className={`${fieldControlClass} block w-20`} /></label>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="activo" defaultChecked={row.activo} /> Activo</label>
        <SubmitButton variant="default" pendingText="…">Guardar</SubmitButton>
      </form>
      <ConfirmSubmit action={deletePrioridadAction} hidden={{ id: row.id }} label="Eliminar" variant="danger" confirm={{ question: "¿Eliminar prioridad?", confirmLabel: "Sí" }} />
      {errOf(state) ? <Alert variant="error">{errOf(state)}</Alert> : null}
    </li>
  );
}
export function PrioridadesAdmin({ rows }: { rows: PrioridadRow[] }) {
  const [cs, ca] = useActionState(createPrioridadAction, undefined);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Prioridades</h2>
      <ul className="flex flex-col gap-2">{rows.map((r) => <PrioridadItem key={r.id} row={r} />)}</ul>
      <form action={ca} className="flex flex-wrap items-end gap-2 rounded-md border border-dashed border-zinc-300 p-3 dark:border-zinc-700">
        <label className="text-xs">Código<input name="code" placeholder="ALTA" className={`${fieldControlClass} block w-40`} /></label>
        <label className="text-xs">Nombre<input name="nombre" className={`${fieldControlClass} block w-40`} /></label>
        <label className="text-xs">Nivel<input name="nivel" type="number" defaultValue={1} className={`${fieldControlClass} block w-20`} /></label>
        <label className="text-xs">Orden<input name="orden" type="number" defaultValue={0} className={`${fieldControlClass} block w-20`} /></label>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="activo" defaultChecked /> Activo</label>
        <SubmitButton pendingText="Creando…">Agregar prioridad</SubmitButton>
      </form>
      {errOf(cs) ? <Alert variant="error">{errOf(cs)}</Alert> : null}
    </section>
  );
}

// ---- Políticas SLA ----
type Opt = { id: string; nombre: string };
function SlaCampos({ row, categorias, prioridades }: { row?: SlaPolicyRow; categorias: Opt[]; prioridades: Opt[] }) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <label className="text-xs">Nombre<input name="nombre" defaultValue={row?.nombre ?? ""} className={`${fieldControlClass} block w-full`} /></label>
      <label className="text-xs">Orden<input name="orden" type="number" defaultValue={row?.orden ?? 0} className={`${fieldControlClass} block w-full`} /></label>
      <label className="text-xs">Categoría (vacío = cualquiera)
        <select name="categoriaId" defaultValue={row?.categoriaId ?? ""} className={`${fieldControlClass} block w-full`}>
          <option value="">Cualquiera</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </label>
      <label className="text-xs">Prioridad (vacío = cualquiera)
        <select name="prioridadId" defaultValue={row?.prioridadId ?? ""} className={`${fieldControlClass} block w-full`}>
          <option value="">Cualquiera</option>
          {prioridades.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>
      </label>
      <label className="text-xs">Resolución (horas)<input name="resolucionHoras" type="number" min={1} defaultValue={row?.resolucionHoras ?? 24} className={`${fieldControlClass} block w-full`} /></label>
      <label className="text-xs">1.ª respuesta (horas, opcional)<input name="primeraRespuestaHoras" type="number" min={1} defaultValue={row?.primeraRespuestaHoras ?? ""} className={`${fieldControlClass} block w-full`} /></label>
      <label className="text-xs">Por vencer (horas antes)<input name="proximoAVencerHoras" type="number" min={0} defaultValue={row?.proximoAVencerHoras ?? 4} className={`${fieldControlClass} block w-full`} /></label>
      <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="activo" defaultChecked={row?.activo ?? true} /> Activa</label>
    </div>
  );
}
function SlaItem({ row, categorias, prioridades }: { row: SlaPolicyRow; categorias: Opt[]; prioridades: Opt[] }) {
  const [state, action] = useActionState(updateSlaAction, undefined);
  return (
    <li className="flex flex-col gap-2 rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span><span className="font-mono text-xs">{row.code}</span> · {row.nombre}</span>
        <span className="text-xs text-zinc-500">{row.categoriaNombre ?? "cualquiera"} / {row.prioridadNombre ?? "cualquiera"} · {row.resolucionHoras}h</span>
      </div>
      <details className="rounded bg-zinc-50 p-2 dark:bg-zinc-900/40">
        <summary className="cursor-pointer text-xs font-medium">Editar</summary>
        <form action={action} className="mt-2 flex flex-col gap-2">
          <input type="hidden" name="id" value={row.id} />
          <SlaCampos row={row} categorias={categorias} prioridades={prioridades} />
          <div><SubmitButton variant="default" pendingText="…">Guardar</SubmitButton></div>
          {errOf(state) ? <Alert variant="error">{errOf(state)}</Alert> : null}
        </form>
      </details>
      <ConfirmSubmit action={deleteSlaAction} hidden={{ id: row.id }} label="Eliminar" variant="danger" confirm={{ question: "¿Eliminar política SLA?", confirmLabel: "Sí" }} />
    </li>
  );
}
export function SlaPoliciesAdmin({ rows, categorias, prioridades }: { rows: SlaPolicyRow[]; categorias: Opt[]; prioridades: Opt[] }) {
  const [cs, ca] = useActionState(createSlaAction, undefined);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Políticas SLA</h2>
      <p className="text-sm text-zinc-500">Resolución determinista: categoría+prioridad &gt; solo prioridad &gt; solo categoría &gt; general. No se permiten dos políticas activas con la misma aplicabilidad.</p>
      <ul className="flex flex-col gap-2">{rows.map((r) => <SlaItem key={r.id} row={r} categorias={categorias} prioridades={prioridades} />)}</ul>
      <form action={ca} className="flex flex-col gap-2 rounded-md border border-dashed border-zinc-300 p-3 dark:border-zinc-700">
        <label className="text-xs">Código<input name="code" placeholder="SLA_ALTA" className={`${fieldControlClass} block w-48`} /></label>
        <SlaCampos categorias={categorias} prioridades={prioridades} />
        <div><SubmitButton pendingText="Creando…">Agregar política</SubmitButton></div>
        {errOf(cs) ? <Alert variant="error">{errOf(cs)}</Alert> : null}
      </form>
    </section>
  );
}
