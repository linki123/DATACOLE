"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ClipboardCheck, History, Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { fieldControlClass } from "@/components/ui/FormField";

type ColegioOpcion = { id: string; nombre: string };

/**
 * Selector de colegio para el hub de diagnósticos: filtra por nombre y abre el
 * diagnóstico de uso o el historial del colegio elegido. Toda la autorización y el
 * aislamiento se aplican en el servidor (estas opciones ya vienen filtradas).
 */
export function DiagnosticoHubPicker({ colegios }: { colegios: ColegioOpcion[] }) {
  const router = useRouter();
  const [filtro, setFiltro] = useState("");
  const [seleccion, setSeleccion] = useState("");

  const filtrados = useMemo(() => {
    const q = filtro.trim().toLowerCase();
    return q ? colegios.filter((c) => c.nombre.toLowerCase().includes(q)) : colegios;
  }, [colegios, filtro]);

  // Mantiene la selección válida respecto al filtro vigente.
  const valor = filtrados.some((c) => c.id === seleccion) ? seleccion : "";
  const disabled = valor === "";

  if (colegios.length === 0) {
    return <p className="text-sm text-muted">No tienes colegios disponibles para diagnosticar.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex flex-1 flex-col gap-1 text-xs font-medium text-muted">
          Buscar colegio
          <span className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
              placeholder="Escribe para filtrar…"
              className={`${fieldControlClass} w-full pl-8`}
            />
          </span>
        </label>
        <label className="flex flex-1 flex-col gap-1 text-xs font-medium text-muted">
          Colegio
          <select value={valor} onChange={(e) => setSeleccion(e.target.value)} className={`${fieldControlClass} w-full`}>
            <option value="">— Elige un colegio —</option>
            {filtrados.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => router.push(`/diagnosticos/colegio/${valor}?nuevo=1`)} disabled={disabled}>
          <ClipboardCheck className="size-4" aria-hidden /> Nuevo diagnóstico
        </Button>
        <Button variant="secondary" onClick={() => router.push(`/diagnosticos/colegio/${valor}`)} disabled={disabled}>
          <ClipboardCheck className="size-4" aria-hidden /> Diagnóstico de uso
        </Button>
        <Button variant="secondary" onClick={() => router.push(`/diagnosticos/historial?colegioId=${valor}`)} disabled={disabled}>
          <History className="size-4" aria-hidden /> Historial
        </Button>
      </div>
      <p className="text-xs text-muted">Elige un colegio para abrir su diagnóstico de uso o revisar su evolución.</p>
    </div>
  );
}
