/**
 * Cálculo PURO de las vistas del calendario en hora de Lima (UTC−5 fijo, sin DST).
 * Sin Prisma: testeable de forma aislada. Las claves de día son `YYYY-MM-DD` (Lima).
 */
const LIMA_OFFSET_MS = 5 * 60 * 60 * 1000;

export type Vista = "dia" | "semana" | "mes" | "agenda";
export type Rango = { inicio: Date; fin: Date };
export type CeldaMes = { key: string; dayNum: number; inMonth: boolean };

export const VISTAS: Vista[] = ["dia", "semana", "mes", "agenda"];

function pad(n: number): string {
  return String(n).padStart(2, "0");
}
function partes(d: Date): { y: number; mo: number; day: number; dow: number; h: number; mi: number } {
  const l = new Date(d.getTime() - LIMA_OFFSET_MS);
  return { y: l.getUTCFullYear(), mo: l.getUTCMonth(), day: l.getUTCDate(), dow: l.getUTCDay(), h: l.getUTCHours(), mi: l.getUTCMinutes() };
}
/** 12:00 Lima del (y,mo,day) como instante UTC: ancla estable para aritmética de fechas. */
function ancla(y: number, mo: number, day: number): Date {
  return new Date(Date.UTC(y, mo, day, 17, 0, 0, 0)); // 12:00 Lima = 17:00 UTC
}
/** 00:00 Lima del (y,mo,day) como instante UTC. */
function inicioDia(y: number, mo: number, day: number): Date {
  return new Date(Date.UTC(y, mo, day, 5, 0, 0, 0)); // 00:00 Lima = 05:00 UTC
}

export function limaDayKey(d: Date): string {
  const p = partes(d);
  return `${p.y}-${pad(p.mo + 1)}-${pad(p.day)}`;
}
export function limaHoraLabel(d: Date): string {
  const p = partes(d);
  return `${pad(p.h)}:${pad(p.mi)}`;
}

/** `YYYY-MM-DD` (Lima) + `HH:MM` (Lima) → instante ISO en UTC. */
export function limaISO(dayKey: string, hhmm: string): string {
  const [y, mo, day] = dayKey.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  return new Date(Date.UTC(y, mo - 1, day, h + 5, mi, 0, 0)).toISOString();
}
/** Valor de un `<input type="datetime-local">` (hora de Lima) → ISO UTC. "" si vacío. */
export function localLimaToISO(local: string): string {
  if (!local) return "";
  const [fecha, hora] = local.split("T");
  if (!fecha || !hora) return "";
  return limaISO(fecha, hora.slice(0, 5));
}
/** ISO UTC → valor `YYYY-MM-DDTHH:MM` para `<input type="datetime-local">` (hora de Lima). */
export function isoToLocalLima(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${limaDayKey(d)}T${limaHoraLabel(d)}`;
}

/** Fecha base (ancla a 12:00 Lima) desde `YYYY-MM-DD`; si falta o es inválida, usa `ahora`. */
export function fechaBaseDesde(iso: string | undefined, ahora: Date): Date {
  if (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, mo, day] = iso.split("-").map(Number);
    const d = ancla(y, mo - 1, day);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const p = partes(ahora);
  return ancla(p.y, p.mo, p.day);
}

export function rangoVista(vista: Vista, base: Date): Rango {
  const p = partes(base);
  if (vista === "dia") {
    const inicio = inicioDia(p.y, p.mo, p.day);
    return { inicio, fin: new Date(inicio.getTime() + 86_400_000) };
  }
  if (vista === "semana") {
    const lunesOffset = (p.dow + 6) % 7;
    const inicio = new Date(inicioDia(p.y, p.mo, p.day).getTime() - lunesOffset * 86_400_000);
    return { inicio, fin: new Date(inicio.getTime() + 7 * 86_400_000) };
  }
  if (vista === "agenda") {
    const inicio = inicioDia(p.y, p.mo, p.day);
    return { inicio, fin: new Date(inicio.getTime() + 30 * 86_400_000) };
  }
  // mes: cuadrícula completa (semanas que tocan el mes) para alinear el grid.
  const primero = inicioDia(p.y, p.mo, 1);
  const dowPrimero = partes(primero).dow;
  const lunesOffset = (dowPrimero + 6) % 7;
  const inicio = new Date(primero.getTime() - lunesOffset * 86_400_000);
  return { inicio, fin: new Date(inicio.getTime() + 42 * 86_400_000) };
}

/** 42 celdas (6 semanas) del mes que contiene `base`, en hora de Lima. */
export function celdasMes(base: Date): CeldaMes[] {
  const p = partes(base);
  const { inicio } = rangoVista("mes", base);
  const out: CeldaMes[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(inicio.getTime() + i * 86_400_000);
    const pd = partes(d);
    out.push({ key: limaDayKey(d), dayNum: pd.day, inMonth: pd.mo === p.mo });
  }
  return out;
}

/** 7 claves de día (lunes→domingo) de la semana que contiene `base`. */
export function celdasSemana(base: Date): string[] {
  const { inicio } = rangoVista("semana", base);
  return Array.from({ length: 7 }, (_, i) => limaDayKey(new Date(inicio.getTime() + i * 86_400_000)));
}

/** Lista de N días (claves) a partir de `base`, para la vista Agenda. */
export function diasAgenda(base: Date, n = 30): string[] {
  const { inicio } = rangoVista("dia", base);
  return Array.from({ length: n }, (_, i) => limaDayKey(new Date(inicio.getTime() + i * 86_400_000)));
}

/** Nueva fecha base (YYYY-MM-DD) al navegar anterior/siguiente según la vista. */
export function navegar(vista: Vista, base: Date, dir: -1 | 1): string {
  const p = partes(base);
  if (vista === "dia") return limaDayKey(ancla(p.y, p.mo, p.day + dir));
  if (vista === "semana") return limaDayKey(ancla(p.y, p.mo, p.day + dir * 7));
  if (vista === "agenda") return limaDayKey(ancla(p.y, p.mo, p.day + dir * 30));
  return limaDayKey(ancla(p.y, p.mo + dir, 1));
}

// ===================== Rejilla horaria (vistas Día/Semana) =====================

export const HORA_INICIO = 7; // primera hora visible
export const HORA_FIN = 21; // última hora visible
export const PX_POR_HORA = 44;
export const DURACION_DEFECTO_MIN = 60;
const SNAP_MIN = 15;

/** Minutos del día (en hora de Lima) a partir de una coordenada Y dentro de la columna, ajustado a 15 min. */
export function minutosDesdeY(y: number): number {
  const min = HORA_INICIO * 60 + (y / PX_POR_HORA) * 60;
  const ajustado = Math.round(min / SNAP_MIN) * SNAP_MIN;
  return Math.max(HORA_INICIO * 60, Math.min(HORA_FIN * 60, ajustado));
}

/** `YYYY-MM-DD` (Lima) + minutos-del-día → ISO UTC. */
export function limaISODesdeMinutos(dayKey: string, minutos: number): string {
  const h = Math.floor(minutos / 60);
  const mi = minutos % 60;
  return limaISO(dayKey, `${pad(h)}:${pad(mi)}`);
}

/** Posición (top) y alto en px de un evento dentro de la columna horaria. */
export function posicionEvento(inicioISO: string, finISO: string | null): { top: number; alto: number } {
  const ini = new Date(inicioISO);
  const p = partes(ini);
  const startMin = p.h * 60 + p.mi;
  let durMin = DURACION_DEFECTO_MIN;
  if (finISO) {
    const f = new Date(finISO);
    durMin = Math.max(SNAP_MIN, (f.getTime() - ini.getTime()) / 60_000);
  }
  const top = Math.max(0, ((startMin - HORA_INICIO * 60) / 60) * PX_POR_HORA);
  const alto = Math.max(PX_POR_HORA / 2, (durMin / 60) * PX_POR_HORA);
  return { top, alto };
}

/** Rango (inicio, fin ISO) a partir de dos posiciones de arrastre; clic simple → duración por defecto. */
export function rangoDesdeMinutos(dayKey: string, m1: number, m2: number): { inicio: string; fin: string } {
  const a = Math.min(m1, m2);
  let b = Math.max(m1, m2);
  if (b - a < SNAP_MIN * 2) b = Math.min(HORA_FIN * 60, a + DURACION_DEFECTO_MIN);
  return { inicio: limaISODesdeMinutos(dayKey, a), fin: limaISODesdeMinutos(dayKey, b) };
}

/** Nueva duración (fin ISO) al redimensionar: mantiene el inicio, ajusta el fin por Y. */
export function finDesdeResize(inicioISO: string, yFin: number, dayKey: string): string {
  const minFin = minutosDesdeY(yFin);
  const ini = new Date(inicioISO);
  const p = partes(ini);
  const minInicio = p.h * 60 + p.mi;
  return limaISODesdeMinutos(dayKey, Math.max(minInicio + SNAP_MIN, minFin));
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export function tituloVista(vista: Vista, base: Date): string {
  const p = partes(base);
  if (vista === "mes") return `${MESES[p.mo]} ${p.y}`;
  if (vista === "semana") {
    const keys = celdasSemana(base);
    return `Semana del ${keys[0]} al ${keys[6]}`;
  }
  if (vista === "agenda") return `Agenda · desde ${limaDayKey(base)}`;
  return `${p.day} de ${MESES[p.mo]} ${p.y}`;
}
