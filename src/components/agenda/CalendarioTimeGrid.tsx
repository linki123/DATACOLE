"use client";

import { useEffect, useState } from "react";
import type { CalendarEvent } from "@/modules/agenda/services/calendario-service";
import {
  HORA_FIN,
  HORA_INICIO,
  PX_POR_HORA,
  finDesdeResize,
  limaHoraLabel,
  limaISODesdeMinutos,
  minutosDesdeY,
  posicionEvento,
  rangoDesdeMinutos,
} from "@/modules/agenda/vista";
import { accionAlSoltar, superaUmbralDrag, UMBRAL_DRAG_PX } from "@/modules/agenda/interaccion-calendario";
import { OWNER_BARS, tonoEvento } from "@/components/agenda/colores";

type Props = {
  dias: string[];
  eventosPorDia: Map<string, CalendarEvent[]>;
  hoyKey: string;
  canGestionar: boolean;
  owners: { userId: string }[];
  ownerIndex: Map<string, number>;
  onCrear: (inicioISO: string, finISO: string) => void;
  onActualizarHorario: (ev: CalendarEvent, inicioISO: string, finISO: string) => void;
  onAbrir: (ev: CalendarEvent) => void;
};

// Estados de interacción EXPLÍCITOS: crear (rango en cuadrícula), mover (drag de evento)
// y resize (handle inferior). `activo` indica que ya se superó el umbral de arrastre;
// hasta entonces el gesto sigue siendo un clic candidato.
type Inter =
  | { kind: "crear"; dayKey: string; x0: number; y0: number; mIni: number; mAct: number; activo: boolean }
  | { kind: "mover"; ev: CalendarEvent; movible: boolean; dayKey: string; x0: number; y0: number; durMin: number; grabOffsetMin: number; nuevoStartMin: number; activo: boolean }
  | { kind: "resize"; ev: CalendarEvent; dayKey: string; x0: number; y0: number; y: number; activo: boolean };

const HORAS = Array.from({ length: HORA_FIN - HORA_INICIO + 1 }, (_, i) => HORA_INICIO + i);
const MIN_INICIO = HORA_INICIO * 60;
const MIN_FIN = HORA_FIN * 60;

function colDesdePunto(clientX: number, clientY: number): { dayKey: string; y: number } | null {
  const el = (document.elementFromPoint(clientX, clientY) as HTMLElement | null)?.closest<HTMLElement>("[data-daycol]");
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  return { dayKey: el.dataset.daykey ?? "", y: clientY - rect.top };
}
function yEnColumna(e: React.PointerEvent): { dayKey: string; y: number } | null {
  const col = (e.target as HTMLElement).closest<HTMLElement>("[data-daycol]");
  if (!col) return null;
  return { dayKey: col.dataset.daykey ?? "", y: e.clientY - col.getBoundingClientRect().top };
}
function startMinDeEvento(ev: CalendarEvent): number {
  return minutosDesdeY(posicionEvento(ev.inicio, ev.fin).top);
}
function duracionMin(ev: CalendarEvent): number {
  return ev.fin ? Math.max(15, (new Date(ev.fin).getTime() - new Date(ev.inicio).getTime()) / 60000) : 60;
}

export function CalendarioTimeGrid({ dias, eventosPorDia, hoyKey, canGestionar, owners, ownerIndex, onCrear, onActualizarHorario, onAbrir }: Props) {
  const [inter, setInter] = useState<Inter | null>(null);

  useEffect(() => {
    if (!inter) return;
    const i = inter;
    function move(e: PointerEvent) {
      const supero = i.activo || superaUmbralDrag(e.clientX - i.x0, e.clientY - i.y0);
      if (!supero) return; // por debajo del umbral: sigue siendo clic
      if (i.kind === "crear") {
        const info = colDesdePunto(e.clientX, e.clientY);
        setInter({ ...i, mAct: info ? minutosDesdeY(info.y) : i.mAct, activo: true });
      } else if (i.kind === "mover") {
        if (!i.movible) return; // sin permiso de mover: nunca se arrastra
        const info = colDesdePunto(e.clientX, e.clientY);
        const punteroMin = info ? minutosDesdeY(info.y) : i.nuevoStartMin + i.grabOffsetMin;
        const bruto = punteroMin - i.grabOffsetMin;
        const nuevoStartMin = Math.max(MIN_INICIO, Math.min(MIN_FIN - i.durMin, bruto));
        setInter({ ...i, dayKey: info?.dayKey ?? i.dayKey, nuevoStartMin, activo: true });
      } else {
        const info = colDesdePunto(e.clientX, e.clientY);
        setInter({ ...i, y: info ? info.y : i.y, activo: true });
      }
    }
    function up(e: PointerEvent) {
      setInter(null);
      const supero = i.activo || superaUmbralDrag(e.clientX - i.x0, e.clientY - i.y0);
      if (i.kind === "crear") {
        if (accionAlSoltar({ origen: "grid", movible: true, superoUmbral: supero }) === "CREAR") {
          const { inicio, fin } = rangoDesdeMinutos(i.dayKey, i.mIni, i.mAct);
          onCrear(inicio, fin);
        }
        return;
      }
      if (i.kind === "mover") {
        const acc = accionAlSoltar({ origen: "evento-mover", movible: i.movible, superoUmbral: supero });
        if (acc === "ABRIR") { onAbrir(i.ev); return; }
        if (acc === "REPROGRAMAR") {
          const inicio = limaISODesdeMinutos(i.dayKey, i.nuevoStartMin);
          const fin = limaISODesdeMinutos(i.dayKey, Math.min(MIN_FIN, i.nuevoStartMin + i.durMin));
          // Solo persiste si realmente cambió; un drag que vuelve al mismo lugar no abre ni reprograma.
          if (inicio !== i.ev.inicio || (i.ev.fin ?? "") !== fin) onActualizarHorario(i.ev, inicio, fin);
        }
        return;
      }
      const acc = accionAlSoltar({ origen: "evento-resize", movible: true, superoUmbral: supero });
      if (acc === "ABRIR") onAbrir(i.ev);
      else if (acc === "REDIMENSIONAR") onActualizarHorario(i.ev, i.ev.inicio, finDesdeResize(i.ev.inicio, i.y, i.dayKey));
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
  }, [inter, onCrear, onActualizarHorario, onAbrir]);

  const alto = (HORA_FIN - HORA_INICIO) * PX_POR_HORA;

  return (
    <div className="overflow-x-auto">
      <div className="flex min-w-[640px]">
        <div className="w-12 shrink-0 pt-6 text-right text-[11px] text-muted">
          {HORAS.map((h) => <div key={h} style={{ height: PX_POR_HORA }}>{String(h).padStart(2, "0")}:00</div>)}
        </div>
        <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${dias.length}, minmax(0, 1fr))` }}>
          {dias.map((dayKey) => {
            const [, mo, d] = dayKey.split("-");
            const evs = eventosPorDia.get(dayKey) ?? [];
            return (
              <div key={dayKey} className="border-l border-app-border first:border-l-0">
                <div className={`h-6 text-center text-xs font-medium ${dayKey === hoyKey ? "text-primary-700 dark:text-primary-300" : "text-muted"}`}>{d}/{mo}</div>
                <div
                  data-daycol
                  data-daykey={dayKey}
                  className="relative touch-none bg-surface"
                  style={{ height: alto }}
                  onPointerDown={(e) => {
                    if (!canGestionar) return;
                    // La cuadrícula IGNORA los gestos que nacen dentro de un evento.
                    if ((e.target as HTMLElement).closest('[data-calendar-event="true"]')) return;
                    const info = yEnColumna(e);
                    if (!info) return;
                    const m = minutosDesdeY(info.y);
                    setInter({ kind: "crear", dayKey, x0: e.clientX, y0: e.clientY, mIni: m, mAct: m, activo: false });
                  }}
                >
                  {HORAS.map((h, idx) => <div key={h} className="pointer-events-none absolute inset-x-0 z-0 border-t border-app-border/60" style={{ top: idx * PX_POR_HORA }} />)}

                  {inter?.kind === "crear" && inter.dayKey === dayKey && inter.activo ? <Ghost mIni={inter.mIni} mFin={inter.mAct} /> : null}

                  {evs.map((ev) => {
                    const movible = canGestionar && ev.reprogramable;
                    // Preview SOLO durante un arrastre activo de ESTE evento.
                    const arr = inter !== null && inter.activo && "ev" in inter && inter.ev.key === ev.key ? inter : null;
                    const arrastrando = arr !== null;
                    let top: number, h: number;
                    if (arr && arr.kind === "mover") {
                      top = ((arr.nuevoStartMin - MIN_INICIO) / 60) * PX_POR_HORA;
                      h = Math.max(18, (arr.durMin / 60) * PX_POR_HORA);
                    } else if (arr && arr.kind === "resize") {
                      const inicioMin = startMinDeEvento(ev);
                      const finMin = minutosDesdeY(arr.y);
                      top = posicionEvento(ev.inicio, ev.fin).top;
                      h = Math.max(18, ((Math.max(inicioMin + 15, finMin) - inicioMin) / 60) * PX_POR_HORA);
                    } else {
                      const pos = posicionEvento(ev.inicio, ev.fin);
                      top = pos.top;
                      h = Math.max(18, pos.alto);
                    }
                    const ownerBar = owners.length > 1 ? OWNER_BARS[(ownerIndex.get(ev.ownerUserId) ?? 0) % OWNER_BARS.length] : "";
                    return (
                      <div
                        key={ev.key}
                        data-calendar-event="true"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          const info = yEnColumna(e);
                          if (!info) return;
                          if ((e.target as HTMLElement).dataset.resizeHandle === "true" && movible) {
                            setInter({ kind: "resize", ev, dayKey, x0: e.clientX, y0: e.clientY, y: info.y, activo: false });
                          } else {
                            const grabOffsetMin = minutosDesdeY(info.y) - startMinDeEvento(ev);
                            setInter({ kind: "mover", ev, movible, dayKey, x0: e.clientX, y0: e.clientY, durMin: duracionMin(ev), grabOffsetMin, nuevoStartMin: startMinDeEvento(ev), activo: false });
                          }
                        }}
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => e.stopPropagation()}
                        className={`absolute inset-x-0.5 select-none touch-none overflow-hidden rounded px-1 text-[11px] ${arrastrando ? "z-20 ring-1 ring-primary-500 shadow-md" : "z-10"} ${tonoEvento(ev)} ${ownerBar ? `border-l-4 ${ownerBar}` : ""} ${movible ? "cursor-grab" : "cursor-pointer"}`}
                        style={{ top, height: h }}
                        title={`${ev.titulo}${ev.colegioNombre ? ` · ${ev.colegioNombre}` : ""}`}
                      >
                        <span className="font-medium">{limaHoraLabel(new Date(ev.inicio))}</span> {ev.titulo}
                        {movible ? <span data-resize-handle="true" className="absolute inset-x-0 bottom-0 z-30 h-2 cursor-ns-resize" /> : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {canGestionar ? <p className="mt-2 text-[11px] text-muted">Pulsa una franja para crear; haz clic en un evento para abrir su detalle; arrástralo (más de {UMBRAL_DRAG_PX}px) para moverlo; usa el borde inferior para cambiar la duración.</p> : null}
    </div>
  );
}

function Ghost({ mIni, mFin }: { mIni: number; mFin: number }) {
  const a = Math.min(mIni, mFin);
  const b = Math.max(mIni, mFin);
  const top = ((a - HORA_INICIO * 60) / 60) * PX_POR_HORA;
  const h = Math.max(PX_POR_HORA / 2, ((b - a) / 60) * PX_POR_HORA);
  return <div className="pointer-events-none absolute inset-x-0.5 z-10 rounded bg-primary-500/30 ring-1 ring-primary-500" style={{ top, height: h }} />;
}
