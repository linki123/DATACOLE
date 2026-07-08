"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { fieldControlClass } from "@/components/ui/FormField";
import { useToast } from "@/components/ui/Toast";
import { importarUsoAction, previewUsoAction, registrarUsoAction } from "@/modules/uso-modulos/actions/uso-modulo-actions";
import type { PreviewImport } from "@/modules/uso-modulos/services/uso-modulo-service";
import type { ActionResult } from "@/types";

type Opcion = { id: string; nombre: string };

/** Registro/actualización individual de uso (idempotente por colegio+módulo+periodo). */
export function RegistroUsoForm({ colegios, modulos, preselectColegioId }: { colegios: Opcion[]; modulos: Opcion[]; preselectColegioId?: string }) {
  const [state, action] = useActionState<ActionResult<{ accion: string }> | undefined, FormData>(registrarUsoAction, undefined);
  const { toast } = useToast();
  useEffect(() => {
    if (state?.ok) toast({ variant: "success", title: state.data.accion === "creado" ? "Uso registrado" : "Uso actualizado" });
    else if (state && !state.ok) toast({ variant: "error", title: state.error.message });
  }, [state, toast]);
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-xs">Colegio
          <select name="colegioId" defaultValue={preselectColegioId ?? ""} required className={`${fieldControlClass} mt-1 block w-full`}><option value="">Selecciona…</option>{colegios.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
        </label>
        <label className="text-xs">Módulo
          <select name="moduloId" required className={`${fieldControlClass} mt-1 block w-full`}><option value="">Selecciona…</option>{modulos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select>
        </label>
        <label className="text-xs">Periodo<input name="periodo" type="month" required className={`${fieldControlClass} mt-1 block w-full`} /></label>
        <label className="text-xs">Cantidad de uso<input name="cantidadUso" type="number" min={0} required className={`${fieldControlClass} mt-1 block w-full`} /></label>
        <label className="text-xs">Porcentaje (0-100)<input name="porcentajeUso" type="number" min={0} max={100} step="0.1" className={`${fieldControlClass} mt-1 block w-full`} /></label>
        <label className="text-xs">Usuarios activos<input name="usuariosActivos" type="number" min={0} className={`${fieldControlClass} mt-1 block w-full`} /></label>
        <label className="text-xs">Total usuarios<input name="totalUsuarios" type="number" min={0} className={`${fieldControlClass} mt-1 block w-full`} /></label>
        <label className="text-xs sm:col-span-2">Observación<input name="observacion" className={`${fieldControlClass} mt-1 block w-full`} /></label>
      </div>
      <div><SubmitButton pendingText="Guardando…">Registrar / actualizar</SubmitButton></div>
      {state && !state.ok ? <Alert variant="error">{state.error.message}</Alert> : null}
      {state?.ok ? <Alert variant="success">Registro {state.data.accion}. Si ya existía, se actualizó (sin duplicar).</Alert> : null}
    </form>
  );
}

/** Asistente de importación: archivo + periodo → vista previa (no escribe) → importar. */
export function ImportarUsoWizard() {
  const formRef = useRef<HTMLFormElement>(null);
  const [preview, setPreview] = useState<PreviewImport | null>(null);
  const [resultado, setResultado] = useState<{ estado: string; creados: number; actualizados: number; invalidas: number } | null>(null);
  const [pending, start] = useTransition();
  const { toast } = useToast();

  const ejecutar = (fn: typeof previewUsoAction | typeof importarUsoAction, esImport: boolean) => {
    if (!formRef.current) return;
    const fd = new FormData(formRef.current);
    start(async () => {
      const r = await fn(undefined, fd);
      if (!r.ok) { toast({ variant: "error", title: r.error.message }); return; }
      if (esImport) { setResultado(r.data as { estado: string; creados: number; actualizados: number; invalidas: number }); toast({ variant: "success", title: "Importación procesada" }); }
      else { setPreview(r.data as PreviewImport); setResultado(null); }
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <form ref={formRef} className="flex flex-wrap items-end gap-3 rounded-lg border border-app-border p-3">
        <label className="text-xs">Archivo (.xlsx / .csv)<input name="archivo" type="file" accept=".xlsx,.csv" required className="mt-1 block text-sm" /></label>
        <label className="text-xs">Periodo<input name="periodo" type="month" required className={`${fieldControlClass} mt-1 block w-40`} /></label>
        <label className="text-xs">Modo
          <select name="modo" defaultValue="PARCIAL" className={`${fieldControlClass} mt-1 block w-40`}><option value="PARCIAL">Parcial</option><option value="TODO_O_NADA">Todo o nada</option></select>
        </label>
        <Button variant="secondary" type="button" disabled={pending} onClick={() => ejecutar(previewUsoAction, false)}>Vista previa</Button>
        <Button variant="primary" type="button" disabled={pending || !preview} onClick={() => ejecutar(importarUsoAction, true)}>Importar</Button>
      </form>

      {preview ? (
        <div className="surface-card flex flex-col gap-2 p-3 text-sm">
          <p className="font-medium">Vista previa (no se ha modificado la base)</p>
          <div className="flex flex-wrap gap-3 text-xs">
            <span>Filas: <b>{preview.filasTotales}</b></span>
            <span className="text-emerald-700 dark:text-emerald-400">Válidas: <b>{preview.validas}</b></span>
            <span className="text-red-700 dark:text-red-400">Inválidas: <b>{preview.invalidas}</b></span>
            <span>Nuevos: <b>{preview.nuevos}</b></span>
            <span>Actualizar: <b>{preview.actualizar}</b></span>
            <span>Duplicados en archivo: <b>{preview.duplicadosArchivo}</b></span>
          </div>
          {preview.errores.length > 0 ? (
            <div className="max-h-48 overflow-auto rounded border border-app-border">
              <table className="w-full text-xs">
                <thead className="bg-surface-muted/60"><tr><th className="p-1 text-left">Fila</th><th className="p-1 text-left">Columna</th><th className="p-1 text-left">Valor</th><th className="p-1 text-left">Error</th></tr></thead>
                <tbody>{preview.errores.slice(0, 100).map((e, i) => <tr key={i} className="border-t border-app-border"><td className="p-1">{e.fila}</td><td className="p-1">{e.columna ?? "—"}</td><td className="p-1">{e.valor ?? "—"}</td><td className="p-1">{e.mensaje}</td></tr>)}</tbody>
              </table>
            </div>
          ) : null}
        </div>
      ) : null}

      {resultado ? (
        <Alert variant={resultado.estado === "FALLIDA" ? "error" : "success"}>
          Importación {resultado.estado.replace(/_/g, " ").toLowerCase()} · creados {resultado.creados} · actualizados {resultado.actualizados} · inválidas {resultado.invalidas}.
        </Alert>
      ) : null}
    </div>
  );
}
