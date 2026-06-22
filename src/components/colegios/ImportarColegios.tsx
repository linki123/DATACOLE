"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { fieldControlClass } from "@/components/ui/FormField";
import { previsualizarImportacionAction, importarColegiosAction } from "@/modules/importacion/actions/importacion-actions";
import type { DuplicadoEstrategia, ImportacionPreview, ImportacionResultado, ModoImport, NivelFila } from "@/modules/importacion/types";

const NIVEL_CLASE: Record<NivelFila, string> = {
  valida: "text-emerald-700 dark:text-emerald-400",
  advertencia: "text-amber-700 dark:text-amber-400",
  error: "text-red-700 dark:text-red-400",
};
const NIVEL_LABEL: Record<NivelFila, string> = { valida: "Válida", advertencia: "Advertencia", error: "Error" };

function KPI({ label, value, tono }: { label: string; value: number; tono: string }) {
  return (
    <div className={`rounded-lg border p-3 ${tono}`}>
      <p className="text-xs uppercase tracking-wide opacity-70">{label}</p>
      <p className="text-2xl font-semibold">{value}</p>
    </div>
  );
}

function descargarResultadosCsv(resultado: ImportacionResultado) {
  const esc = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const filas = [
    ["fila", "colegio", "codigo", "estado", "accion", "mensaje"].join(","),
    ...resultado.filas.map((f) => [String(f.fila), esc(f.colegio), esc(f.codigo ?? ""), f.estado, f.accion, esc(f.mensaje)].join(",")),
  ];
  const blob = new Blob(["﻿" + filas.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "resultado-importacion.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export function ImportarColegios() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [estrategia, setEstrategia] = useState<DuplicadoEstrategia>("rechazar");
  const [modo, setModo] = useState<ModoImport>("parcial");
  const [preview, setPreview] = useState<ImportacionPreview | null>(null);
  const [resultado, setResultado] = useState<ImportacionResultado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function buildFd(): FormData | null {
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError("Selecciona un archivo .csv o .xlsx.");
      return null;
    }
    const fd = new FormData();
    fd.set("file", file);
    fd.set("estrategia", estrategia);
    fd.set("modo", modo);
    return fd;
  }

  function onPrevisualizar() {
    setError(null);
    setResultado(null);
    const fd = buildFd();
    if (!fd) return;
    startTransition(async () => {
      const r = await previsualizarImportacionAction(undefined, fd);
      if (r.ok) setPreview(r.data);
      else { setPreview(null); setError(r.error.message); }
    });
  }

  function onImportar() {
    setError(null);
    const fd = buildFd();
    if (!fd) return;
    startTransition(async () => {
      const r = await importarColegiosAction(undefined, fd);
      if (r.ok) { setResultado(r.data); setPreview(null); }
      else setError(r.error.message);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="archivo" className="text-sm font-medium">Archivo (.csv o .xlsx)</label>
            <input id="archivo" ref={fileRef} type="file" accept=".csv,.xlsx" className="text-sm" />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="estrategia" className="text-sm font-medium">Si el colegio ya existe</label>
            <select id="estrategia" value={estrategia} onChange={(e) => setEstrategia(e.target.value as DuplicadoEstrategia)} className={fieldControlClass}>
              <option value="rechazar">Rechazar (marcar error)</option>
              <option value="omitir">Omitir</option>
              <option value="actualizar">Actualizar campos permitidos</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="modo" className="text-sm font-medium">Modo</label>
            <select id="modo" value={modo} onChange={(e) => setModo(e.target.value as ModoImport)} className={fieldControlClass}>
              <option value="parcial">Parcial (importa las válidas)</option>
              <option value="todo_o_nada">Todo o nada</option>
            </select>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" onClick={onPrevisualizar} disabled={pending}>
            {pending ? "Procesando…" : "Previsualizar"}
          </Button>
          <Button variant="primary" onClick={onImportar} disabled={pending || !preview} className="bg-emerald-600 hover:bg-emerald-700">
            Importar
          </Button>
          <Link href="/colegios/importar/plantilla" prefetch={false} className="text-sm text-sky-700 underline dark:text-sky-400">Descargar plantilla XLSX</Link>
          <Link href="/colegios/importar/plantilla?formato=csv" prefetch={false} className="text-sm text-sky-700 underline dark:text-sky-400">CSV</Link>
        </div>
        <p className="text-xs text-zinc-500">El archivo no se almacena: se procesa en memoria. La importación es transaccional por fila.</p>
        {error ? <Alert variant="error">{error}</Alert> : null}
      </section>

      {preview ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Vista previa</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            <KPI label="Total" value={preview.totalFilas} tono="border-zinc-200 dark:border-zinc-800" />
            <KPI label="Válidas" value={preview.validas} tono="border-emerald-200 text-emerald-700 dark:border-emerald-900/50 dark:text-emerald-400" />
            <KPI label="Advertencias" value={preview.advertencias} tono="border-amber-200 text-amber-700 dark:border-amber-900/50 dark:text-amber-400" />
            <KPI label="Errores" value={preview.errores} tono="border-red-200 text-red-700 dark:border-red-900/50 dark:text-red-400" />
            <KPI label="Nuevos" value={preview.nuevos} tono="border-sky-200 text-sky-700 dark:border-sky-900/50 dark:text-sky-400" />
            <KPI label="Actualizar" value={preview.actualizar} tono="border-zinc-200 dark:border-zinc-800" />
            <KPI label="Omitir" value={preview.omitir} tono="border-zinc-200 dark:border-zinc-800" />
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Asesores: <span className="font-medium text-emerald-700 dark:text-emerald-400">{preview.asesoresEncontrados} ok</span> ·{" "}
            <span className="font-medium text-red-700 dark:text-red-400">{preview.asesoresInexistentes} inválidos</span> ·{" "}
            <span className="font-medium text-amber-700 dark:text-amber-400">{preview.asesoresSobreLimite} sobre el límite</span>
          </p>
          <FilasPreview preview={preview} />
        </section>
      ) : null}

      {resultado ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Resultado</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            <KPI label="Procesadas" value={resultado.totalProcesado} tono="border-zinc-200 dark:border-zinc-800" />
            <KPI label="Creados" value={resultado.creados} tono="border-emerald-200 text-emerald-700 dark:border-emerald-900/50 dark:text-emerald-400" />
            <KPI label="Actualizados" value={resultado.actualizados} tono="border-sky-200 text-sky-700 dark:border-sky-900/50 dark:text-sky-400" />
            <KPI label="Omitidos" value={resultado.omitidos} tono="border-zinc-200 dark:border-zinc-800" />
            <KPI label="Fallidos" value={resultado.fallidos} tono="border-red-200 text-red-700 dark:border-red-900/50 dark:text-red-400" />
            <KPI label="Asignaciones" value={resultado.asignacionesCreadas} tono="border-zinc-200 dark:border-zinc-800" />
            <KPI label="Planes" value={resultado.planesCreados} tono="border-zinc-200 dark:border-zinc-800" />
          </div>
          <div>
            <Button variant="secondary" size="sm" onClick={() => descargarResultadosCsv(resultado)}>
              Descargar resultados (CSV)
            </Button>
          </div>
          <ResultadoTabla resultado={resultado} />
        </section>
      ) : null}
    </div>
  );
}

function FilasPreview({ preview }: { preview: ImportacionPreview }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
      <table className="w-full text-sm">
        <thead className="bg-zinc-50 text-left text-xs uppercase text-zinc-500 dark:bg-zinc-900">
          <tr>
            <th className="px-3 py-2">Fila</th><th className="px-3 py-2">Código</th><th className="px-3 py-2">Nombre</th>
            <th className="px-3 py-2">Acción</th><th className="px-3 py-2">Nivel</th><th className="px-3 py-2">Mensajes</th>
          </tr>
        </thead>
        <tbody>
          {preview.filas.map((f) => (
            <tr key={f.fila} className="border-t border-zinc-100 dark:border-zinc-800">
              <td className="px-3 py-2">{f.fila}</td>
              <td className="px-3 py-2 font-mono text-xs">{f.codigo ?? "—"}</td>
              <td className="px-3 py-2">{f.nombre || "—"}</td>
              <td className="px-3 py-2">{f.accion}</td>
              <td className={`px-3 py-2 font-medium ${NIVEL_CLASE[f.nivel]}`}>{NIVEL_LABEL[f.nivel]}</td>
              <td className="px-3 py-2 text-xs text-zinc-600 dark:text-zinc-400">{f.mensajes.join(" ") || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ResultadoTabla({ resultado }: { resultado: ImportacionResultado }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
      <table className="w-full text-sm">
        <thead className="bg-zinc-50 text-left text-xs uppercase text-zinc-500 dark:bg-zinc-900">
          <tr><th className="px-3 py-2">Fila</th><th className="px-3 py-2">Colegio</th><th className="px-3 py-2">Estado</th><th className="px-3 py-2">Mensaje</th></tr>
        </thead>
        <tbody>
          {resultado.filas.map((f) => (
            <tr key={f.fila} className="border-t border-zinc-100 dark:border-zinc-800">
              <td className="px-3 py-2">{f.fila}</td>
              <td className="px-3 py-2">{f.colegio || "—"}</td>
              <td className={`px-3 py-2 font-medium ${f.estado === "fallido" ? "text-red-700 dark:text-red-400" : f.estado === "omitido" ? "text-zinc-500" : "text-emerald-700 dark:text-emerald-400"}`}>{f.estado}</td>
              <td className="px-3 py-2 text-xs text-zinc-600 dark:text-zinc-400">{f.mensaje}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
