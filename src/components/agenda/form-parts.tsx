"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { fieldControlClass } from "@/components/ui/FormField";
import { induccionesDeColegioAction } from "@/modules/actividades/actions/actividad-actions";
import { localLimaToISO } from "@/modules/agenda/vista";

/** Selector de colegio con búsqueda + multiselect de inducciones (deshabilitado sin colegio). */
export function ColegioInducciones({ colegios, requerido, defaultColegioId = "", defaultInduccionIds = [] }: {
  colegios: { id: string; nombre: string }[];
  requerido: boolean;
  defaultColegioId?: string;
  defaultInduccionIds?: string[];
}) {
  const [filtro, setFiltro] = useState("");
  const [colegioId, setColegioId] = useState(defaultColegioId);
  const [inducciones, setInducciones] = useState<{ id: string; nombre: string }[]>([]);
  const [, startTransition] = useTransition();
  const filtrados = useMemo(() => {
    const q = filtro.trim().toLowerCase();
    return q ? colegios.filter((c) => c.nombre.toLowerCase().includes(q)) : colegios;
  }, [colegios, filtro]);
  const defaults = useMemo(() => new Set(defaultInduccionIds), [defaultInduccionIds]);

  useEffect(() => {
    let vivo = true;
    startTransition(async () => {
      if (!colegioId) { if (vivo) setInducciones([]); return; }
      const r = await induccionesDeColegioAction(colegioId);
      if (vivo) setInducciones(r.ok ? r.data : []);
    });
    return () => { vivo = false; };
  }, [colegioId]);

  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-sm">
        Colegio
        <input value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Buscar colegio…" className={`${fieldControlClass} mb-1`} />
        <select name="colegioId" value={colegioId} onChange={(e) => setColegioId(e.target.value)} required={requerido} className={fieldControlClass}>
          <option value="">{requerido ? "— Elige un colegio —" : "— Sin colegio —"}</option>
          {filtrados.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </label>
      {!colegioId ? (
        <p className="text-xs text-muted">Elige un colegio para ver sus inducciones.</p>
      ) : inducciones.length > 0 ? (
        <fieldset className="flex flex-col gap-1 rounded-md border border-app-border p-2">
          <legend className="px-1 text-xs text-muted">Inducciones {requerido ? "" : "(opcional)"}</legend>
          {inducciones.map((i) => (
            <label key={i.id} className="flex items-center gap-2 text-xs">
              <input type="checkbox" name="planInduccionIds" value={i.id} defaultChecked={colegioId === defaultColegioId && defaults.has(i.id)} /> {i.nombre}
            </label>
          ))}
        </fieldset>
      ) : (
        <p className="text-xs text-muted">Este colegio no tiene inducciones de un plan vigente.</p>
      )}
    </div>
  );
}

/** Bloque horario (inicio + fin) en hora de Lima; emite hidden inputs con el ISO. */
export function Horario({ inicio, fin, nombreInicio }: { inicio: string; fin: string; nombreInicio: string }) {
  const [ini, setIni] = useState(inicio);
  const [f, setF] = useState(fin);
  return (
    <div className="grid grid-cols-2 gap-2 text-sm">
      <label className="flex flex-col gap-1">Inicio (Lima)
        <input type="datetime-local" required value={ini} onChange={(e) => setIni(e.target.value)} className={fieldControlClass} />
        <input type="hidden" name={nombreInicio} value={localLimaToISO(ini)} />
      </label>
      <label className="flex flex-col gap-1">Fin
        <input type="datetime-local" value={f} onChange={(e) => setF(e.target.value)} className={fieldControlClass} />
        <input type="hidden" name="fin" value={localLimaToISO(f)} />
      </label>
    </div>
  );
}
