"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ExternalLink, Plus, X } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { fieldControlClass } from "@/components/ui/FormField";
import { ActividadDrawer, type DatosFormActividad } from "@/components/agenda/ActividadDrawer";
import { CalendarioTimeGrid } from "@/components/agenda/CalendarioTimeGrid";
import { EditarEventoForm } from "@/components/agenda/EditarEventoForm";
import { OWNER_BARS, tonoEvento } from "@/components/agenda/colores";
import type { CalendarEvent } from "@/modules/agenda/services/calendario-service";
import {
  celdasMes,
  celdasSemana,
  diasAgenda,
  fechaBaseDesde,
  isoToLocalLima,
  limaDayKey,
  limaHoraLabel,
  localLimaToISO,
  navegar,
  tituloVista,
  VISTAS,
  type Vista,
} from "@/modules/agenda/vista";
import { actualizarHorarioEventoAction, cancelarEventoAction, realizarEventoAction, reprogramarEventoAction } from "@/modules/agenda/actions/calendario-actions";

type Asesor = { asesorProfileId: string; userId: string; nombre: string };
type ActionFn = (p: undefined, fd: FormData) => Promise<{ ok: boolean; error?: { message: string } }>;

type Props = {
  vista: Vista;
  fechaBase: string;
  eventos: CalendarEvent[];
  meUserId: string;
  owners: { userId: string; nombre: string }[];
  asesores: Asesor[];
  selectedAsesorIds: string[];
  puedeGestionar: boolean;
  datosForm: DatosFormActividad | null;
};

const VISTA_LABEL: Record<Vista, string> = { dia: "Día", semana: "Semana", mes: "Mes", agenda: "Agenda" };
const DOW = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export function CalendarioApp(props: Props) {
  const { vista, fechaBase, eventos, meUserId, owners, asesores, selectedAsesorIds, puedeGestionar, datosForm } = props;
  const router = useRouter();
  const base = useMemo(() => fechaBaseDesde(fechaBase, new Date()), [fechaBase]);
  const hoyKey = limaDayKey(new Date());
  const [crear, setCrear] = useState<{ inicio: string; fin: string } | null>(null);
  const [detalle, setDetalle] = useState<CalendarEvent | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [msgTone, setMsgTone] = useState<"error" | "success">("error");

  const ownerIndex = useMemo(() => new Map(owners.map((o, i) => [o.userId, i])), [owners]);
  const porDia = useMemo(() => {
    const m = new Map<string, CalendarEvent[]>();
    for (const ev of eventos) {
      const k = limaDayKey(new Date(ev.inicio));
      (m.get(k) ?? m.set(k, []).get(k)!).push(ev);
    }
    return m;
  }, [eventos]);

  function navTo(p: { vista?: Vista; fecha?: string; asesores?: string[] }) {
    const sp = new URLSearchParams();
    sp.set("vista", p.vista ?? vista);
    sp.set("fecha", p.fecha ?? fechaBase);
    const ases = p.asesores ?? selectedAsesorIds;
    if (ases.length > 0) sp.set("asesores", ases.join(","));
    router.push(`/agenda?${sp.toString()}`);
  }

  async function run(action: ActionFn, fd: FormData) {
    const r = await action(undefined, fd);
    if (r.ok) { setDetalle(null); setMsg(null); router.refresh(); }
    else { setMsgTone("error"); setMsg(r.error?.message ?? "No se pudo completar la acción."); }
  }

  function abrirCrear(inicioISO: string, finISO: string) {
    if (!puedeGestionar || !datosForm) return;
    setCrear({ inicio: isoToLocalLima(inicioISO), fin: isoToLocalLima(finISO) });
  }
  function crearEnDia(dayKey: string) {
    abrirCrear(localLimaToISO(`${dayKey}T09:00`), localLimaToISO(`${dayKey}T10:00`));
  }
  function actualizarHorario(ev: CalendarEvent, inicioISO: string, finISO: string) {
    const fd = new FormData();
    fd.set("kind", ev.kind); fd.set("refId", ev.refId); fd.set("inicio", inicioISO); fd.set("fin", finISO);
    void run(actualizarHorarioEventoAction, fd);
  }
  function onDropDia(dayKey: string, e: React.DragEvent) {
    e.preventDefault();
    const raw = e.dataTransfer.getData("text/plain");
    if (!raw) return;
    let data: { kind: string; refId: string; hora: string };
    try { data = JSON.parse(raw); } catch { return; }
    const fd = new FormData();
    fd.set("kind", data.kind); fd.set("refId", data.refId); fd.set("fechaNueva", localLimaToISO(`${dayKey}T${data.hora}`));
    void run(reprogramarEventoAction, fd);
  }
  function toggleAsesor(id: string) {
    const next = selectedAsesorIds.includes(id) ? selectedAsesorIds.filter((x) => x !== id) : [...selectedAsesorIds, id];
    navTo({ asesores: next });
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button variant="secondary" size="sm" onClick={() => navTo({ fecha: hoyKey })}>Hoy</Button>
          <button onClick={() => navTo({ fecha: navegar(vista, base, -1) })} className="rounded-md border border-app-border p-1.5 hover:bg-surface-muted" aria-label="Anterior"><ChevronLeft className="size-4" /></button>
          <button onClick={() => navTo({ fecha: navegar(vista, base, 1) })} className="rounded-md border border-app-border p-1.5 hover:bg-surface-muted" aria-label="Siguiente"><ChevronRight className="size-4" /></button>
          <input type="date" value={fechaBase} onChange={(e) => e.target.value && navTo({ fecha: e.target.value })} className={`${fieldControlClass} ml-1 w-40`} aria-label="Ir a fecha" />
          <span className="ml-2 text-sm font-medium capitalize text-foreground">{tituloVista(vista, base)}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-md border border-app-border p-0.5 text-xs">
            {VISTAS.map((v) => (
              <button key={v} onClick={() => navTo({ vista: v })} className={`rounded px-2.5 py-1 ${v === vista ? "bg-primary-600 text-white" : "text-muted hover:bg-surface-muted"}`}>{VISTA_LABEL[v]}</button>
            ))}
          </div>
          {puedeGestionar && datosForm ? (
            <Button size="sm" onClick={() => abrirCrear(localLimaToISO(`${fechaBase}T09:00`), localLimaToISO(`${fechaBase}T10:00`))}><Plus className="size-4" /> Nueva actividad</Button>
          ) : null}
        </div>
      </div>

      {asesores.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-app-border bg-surface-muted/40 p-2 text-xs">
          <span className="font-medium text-muted">Asesores:</span>
          {asesores.map((a) => {
            const on = selectedAsesorIds.includes(a.asesorProfileId);
            return (
              <button key={a.asesorProfileId} onClick={() => toggleAsesor(a.asesorProfileId)} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${on ? "border-primary-400 bg-primary-50 text-primary-800 dark:bg-primary-950/40 dark:text-primary-200" : "border-app-border text-muted"}`}>
                <input type="checkbox" readOnly checked={on} className="pointer-events-none" /> {a.nombre}
              </button>
            );
          })}
          {selectedAsesorIds.length === 0 ? <span className="text-muted">(mostrando tu calendario)</span> : null}
        </div>
      ) : null}

      {msg ? <Alert variant={msgTone}>{msg}</Alert> : null}

      <div className="flex flex-wrap gap-3 text-xs text-muted">
        <Leyenda clase="bg-teal-400" label="Reunión" />
        <Leyenda clase="bg-amber-400" label="Pendiente" />
        <Leyenda clase="bg-emerald-400" label="Realizada" />
        <Leyenda clase="bg-red-400" label="Vencida/Cancelada" />
      </div>

      {/* Vistas */}
      {vista === "mes" ? (
        <>
          <div className="hidden md:block"><MesGrid base={base} porDia={porDia} hoyKey={hoyKey} onDia={crearEnDia} onDrop={onDropDia} onAbrir={setDetalle} owners={owners} ownerIndex={ownerIndex} puedeGestionar={puedeGestionar} navDia={(k) => navTo({ vista: "dia", fecha: k })} /></div>
          <div className="md:hidden"><AgendaLista dias={celdasMes(base).filter((c) => c.inMonth).map((c) => c.key)} porDia={porDia} hoyKey={hoyKey} onAbrir={setDetalle} owners={owners} ownerIndex={ownerIndex} /></div>
        </>
      ) : vista === "agenda" ? (
        <AgendaLista dias={diasAgenda(base)} porDia={porDia} hoyKey={hoyKey} onAbrir={setDetalle} owners={owners} ownerIndex={ownerIndex} />
      ) : (
        <>
          <div className="hidden md:block">
            <CalendarioTimeGrid
              dias={vista === "dia" ? [limaDayKey(base)] : celdasSemana(base)}
              eventosPorDia={porDia}
              hoyKey={hoyKey}
              canGestionar={puedeGestionar}
              owners={owners}
              ownerIndex={ownerIndex}
              onCrear={abrirCrear}
              onActualizarHorario={actualizarHorario}
              onAbrir={setDetalle}
            />
          </div>
          <div className="md:hidden"><AgendaLista dias={vista === "dia" ? [limaDayKey(base)] : celdasSemana(base)} porDia={porDia} hoyKey={hoyKey} onAbrir={setDetalle} owners={owners} ownerIndex={ownerIndex} /></div>
        </>
      )}

      {crear && datosForm ? <ActividadDrawer abierto onClose={() => setCrear(null)} inicioPrefill={crear.inicio} finPrefill={crear.fin} datosForm={datosForm} onCreado={(m) => { setMsgTone("success"); setMsg(m); }} /> : null}

      {detalle ? (
        <DetallePanel
          ev={detalle}
          meUserId={meUserId}
          puedeGestionar={puedeGestionar}
          colegios={datosForm?.colegios ?? []}
          onClose={() => setDetalle(null)}
          onRun={run}
          onEdited={() => { setDetalle(null); router.refresh(); }}
        />
      ) : null}
    </div>
  );
}

function Leyenda({ clase, label }: { clase: string; label: string }) {
  return <span className="inline-flex items-center gap-1"><span className={`inline-block size-2.5 rounded-sm ${clase}`} /> {label}</span>;
}

function Chip({ ev, owners, ownerIndex, onAbrir, draggable }: { ev: CalendarEvent; owners: { userId: string }[]; ownerIndex: Map<string, number>; onAbrir: (e: CalendarEvent) => void; draggable: boolean }) {
  const ownerBar = owners.length > 1 ? OWNER_BARS[(ownerIndex.get(ev.ownerUserId) ?? 0) % OWNER_BARS.length] : "";
  return (
    <button
      type="button"
      draggable={draggable}
      onDragStart={(e) => { e.dataTransfer.setData("text/plain", JSON.stringify({ kind: ev.kind, refId: ev.refId, hora: limaHoraLabel(new Date(ev.inicio)) })); }}
      onClick={() => onAbrir(ev)}
      className={`block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] ${tonoEvento(ev)} ${ownerBar ? `border-l-4 ${ownerBar}` : ""} ${draggable ? "cursor-grab" : "cursor-pointer"}`}
      title={`${ev.titulo}${ev.colegioNombre ? ` · ${ev.colegioNombre}` : ""}`}
    >
      <span className="font-medium">{limaHoraLabel(new Date(ev.inicio))}</span> {ev.titulo}
    </button>
  );
}

function MesGrid({ base, porDia, hoyKey, onDia, onDrop, onAbrir, owners, ownerIndex, puedeGestionar, navDia }: {
  base: Date; porDia: Map<string, CalendarEvent[]>; hoyKey: string; onDia: (k: string) => void; onDrop: (k: string, e: React.DragEvent) => void;
  onAbrir: (e: CalendarEvent) => void; owners: { userId: string }[]; ownerIndex: Map<string, number>; puedeGestionar: boolean; navDia: (k: string) => void;
}) {
  const celdas = celdasMes(base);
  return (
    <div>
      <div className="grid grid-cols-7 gap-px text-center text-xs font-medium text-muted">{DOW.map((d) => <div key={d} className="py-1">{d}</div>)}</div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-md border border-app-border bg-app-border">
        {celdas.map((c) => {
          const evs = porDia.get(c.key) ?? [];
          return (
            <div key={c.key} onDragOver={(e) => e.preventDefault()} onDrop={(e) => onDrop(c.key, e)} className={`min-h-24 bg-surface p-1 ${c.inMonth ? "" : "opacity-50"}`}>
              <button type="button" onClick={() => puedeGestionar && onDia(c.key)} className={`mb-1 flex h-5 w-5 items-center justify-center rounded-full text-xs ${c.key === hoyKey ? "bg-primary-600 font-semibold text-white" : "text-muted hover:bg-surface-muted"}`}>{c.dayNum}</button>
              <div className="flex flex-col gap-0.5">
                {evs.slice(0, 3).map((ev) => <Chip key={ev.key} ev={ev} owners={owners} ownerIndex={ownerIndex} onAbrir={onAbrir} draggable={puedeGestionar && ev.reprogramable} />)}
                {evs.length > 3 ? <button onClick={() => navDia(c.key)} className="text-[11px] text-primary-700 dark:text-primary-300">+{evs.length - 3} más</button> : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AgendaLista({ dias, porDia, hoyKey, onAbrir, owners, ownerIndex }: { dias: string[]; porDia: Map<string, CalendarEvent[]>; hoyKey: string; onAbrir: (e: CalendarEvent) => void; owners: { userId: string }[]; ownerIndex: Map<string, number> }) {
  const conEventos = dias.map((k) => ({ k, evs: porDia.get(k) ?? [] })).filter((x) => x.evs.length > 0);
  if (conEventos.length === 0) return <p className="rounded-md border border-dashed border-app-border p-6 text-center text-sm text-muted">No hay actividades en este periodo.</p>;
  return (
    <div className="flex flex-col gap-3">
      {conEventos.map(({ k, evs }) => (
        <div key={k} className="flex flex-col gap-1">
          <h3 className={`text-xs font-semibold uppercase ${k === hoyKey ? "text-primary-700 dark:text-primary-300" : "text-muted"}`}>{k}{k === hoyKey ? " · Hoy" : ""}</h3>
          {evs.map((ev) => <Chip key={ev.key} ev={ev} owners={owners} ownerIndex={ownerIndex} onAbrir={onAbrir} draggable={false} />)}
        </div>
      ))}
    </div>
  );
}

function DetallePanel({ ev, meUserId, puedeGestionar, colegios, onClose, onRun, onEdited }: {
  ev: CalendarEvent; meUserId: string; puedeGestionar: boolean; colegios: { id: string; nombre: string }[]; onClose: () => void;
  onRun: (action: ActionFn, fd: FormData) => Promise<void>; onEdited: () => void;
}) {
  const [fecha, setFecha] = useState(isoToLocalLima(ev.inicio));
  const [accion, setAccion] = useState<"none" | "realizar" | "cancelar">("none");
  const [editando, setEditando] = useState(false);
  const [resultado, setResultado] = useState("");
  const [motivo, setMotivo] = useState("");
  const esPendiente = ev.kind === "pendiente";
  const esMio = ev.ownerUserId === meUserId;
  const activo = ev.estado !== "REALIZADA" && ev.estado !== "CANCELADA";
  const puedeRealizar = activo && puedeGestionar && (esPendiente ? esMio : true);
  const puedeCancelar = activo && puedeGestionar && (esPendiente ? esMio : true);
  const puedeEditar = activo && puedeGestionar && (esPendiente ? esMio : true);

  function realizar() {
    const fd = new FormData();
    fd.set("kind", ev.kind); fd.set("refId", ev.refId);
    if (!esPendiente) fd.set("resultado", resultado);
    void onRun(realizarEventoAction, fd);
  }
  function cancelar() {
    const fd = new FormData();
    fd.set("kind", ev.kind); fd.set("refId", ev.refId); fd.set("motivo", motivo);
    void onRun(cancelarEventoAction, fd);
  }
  function reprogramar() {
    const fd = new FormData();
    fd.set("kind", ev.kind); fd.set("refId", ev.refId); fd.set("inicio", localLimaToISO(fecha));
    void onRun(actualizarHorarioEventoAction, fd);
  }

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/30" onClick={onClose} aria-hidden />
      <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col gap-3 overflow-y-auto border-l border-app-border bg-surface p-5 shadow-xl text-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">{ev.titulo}</h2>
          <button type="button" onClick={onClose} className="rounded-md p-1 text-muted hover:bg-surface-muted" aria-label="Cerrar"><X className="size-5" /></button>
        </div>
        <dl className="flex flex-col gap-1 text-xs text-muted">
          <div><span className="font-medium text-foreground">Tipo:</span> {ev.kind === "reunion" ? "Reunión" : "Pendiente"}</div>
          {ev.colegioNombre ? <div><span className="font-medium text-foreground">Colegio:</span> {ev.colegioNombre}</div> : null}
          {ev.inducciones > 0 ? <div><span className="font-medium text-foreground">Inducciones:</span> {ev.inducciones}</div> : null}
          <div><span className="font-medium text-foreground">Horario:</span> {limaDayKey(new Date(ev.inicio))} {limaHoraLabel(new Date(ev.inicio))}{ev.fin ? `–${limaHoraLabel(new Date(ev.fin))}` : ""} (Lima)</div>
          <div><span className="font-medium text-foreground">Asignado a:</span> {ev.ownerNombre}</div>
          <div><span className="font-medium text-foreground">Estado:</span> {ev.estado}</div>
        </dl>

        <div className="flex flex-wrap gap-2">
          {ev.enlace ? <a href={ev.enlace} target="_blank" rel="noopener noreferrer" className={buttonClasses("secondary", "sm")}><ExternalLink className="size-4" /> Abrir enlace</a> : null}
          {!esPendiente ? <Link href={`/reuniones/${ev.refId}`} className={buttonClasses("secondary", "sm")}>Ficha</Link> : null}
        </div>

        {puedeRealizar || puedeCancelar || puedeEditar ? (
          <div className="flex flex-wrap gap-2 border-t border-app-border pt-3">
            {puedeRealizar ? <Button size="sm" variant="primary" onClick={() => { setAccion(accion === "realizar" ? "none" : "realizar"); setEditando(false); }}>Marcar realizada</Button> : null}
            {puedeEditar ? <Button size="sm" variant="secondary" onClick={() => { setEditando((v) => !v); setAccion("none"); }}>Editar</Button> : null}
            {puedeCancelar ? <Button size="sm" variant="secondary" onClick={() => { setAccion(accion === "cancelar" ? "none" : "cancelar"); setEditando(false); }}>Cancelar</Button> : null}
          </div>
        ) : null}

        {editando ? <EditarEventoForm ev={ev} colegios={colegios} onDone={onEdited} /> : null}

        {accion === "realizar" ? (
          <div className="flex flex-col gap-2 rounded-md border border-app-border p-2">
            {!esPendiente ? <label className="flex flex-col gap-1 text-xs">Resultado<textarea value={resultado} onChange={(e) => setResultado(e.target.value)} rows={2} className={fieldControlClass} /></label> : null}
            <Button size="sm" onClick={realizar}>Confirmar realizada</Button>
          </div>
        ) : null}

        {accion === "cancelar" ? (
          <div className="flex flex-col gap-2 rounded-md border border-app-border p-2">
            {!esPendiente ? <label className="flex flex-col gap-1 text-xs">Motivo<input value={motivo} onChange={(e) => setMotivo(e.target.value)} className={fieldControlClass} /></label> : null}
            <Button size="sm" variant="danger" onClick={cancelar}>Confirmar cancelación</Button>
          </div>
        ) : null}

        {puedeGestionar && ev.reprogramable ? (
          <div className="flex flex-col gap-1 border-t border-app-border pt-3">
            <label className="text-xs font-medium text-muted">Reprogramar (Lima)</label>
            <div className="flex gap-2">
              <input type="datetime-local" value={fecha} onChange={(e) => setFecha(e.target.value)} className={`${fieldControlClass} flex-1`} />
              <Button size="sm" onClick={reprogramar}>Mover</Button>
            </div>
            <p className="text-[11px] text-muted">También puedes arrastrar el evento en el calendario.</p>
          </div>
        ) : null}
      </aside>
    </>
  );
}
