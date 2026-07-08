import type { MetaPeriodicidad } from "@/generated/prisma/client";

/**
 * Periodos de metas en la zona horaria oficial America/Lima (UTC−5 fijo, sin horario
 * de verano). Reglas de negocio aprobadas:
 *  - Semana: lunes 00:00 → domingo 23:59:59.999 (se modela como rango semiabierto
 *    [lunes 00:00, lunes siguiente 00:00)).
 *  - Día/Mes: límites en hora de Lima, almacenados como instantes UTC.
 * Funciones PURAS y testeables (no dependen de la hora del proceso salvo el `ahora`
 * que se pasa explícitamente).
 */
const LIMA_OFFSET_MS = 5 * 60 * 60 * 1000; // UTC−5

export type Rango = { inicio: Date; fin: Date }; // semiabierto: [inicio, fin)

function partesLima(d: Date): { y: number; mo: number; day: number; dow: number } {
  const l = new Date(d.getTime() - LIMA_OFFSET_MS); // mueve el "reloj" a Lima
  return { y: l.getUTCFullYear(), mo: l.getUTCMonth(), day: l.getUTCDate(), dow: l.getUTCDay() };
}

/** 00:00 hora de Lima del (y, mo, day) expresado como instante UTC. */
function inicioLimaUtc(y: number, mo: number, day: number): Date {
  return new Date(Date.UTC(y, mo, day, 5, 0, 0, 0)); // 00:00 Lima = 05:00 UTC
}

export function rangoDia(fecha: Date): Rango {
  const { y, mo, day } = partesLima(fecha);
  const inicio = inicioLimaUtc(y, mo, day);
  return { inicio, fin: new Date(inicio.getTime() + 86_400_000) };
}

export function rangoSemana(fecha: Date): Rango {
  const { y, mo, day, dow } = partesLima(fecha);
  const lunesOffset = (dow + 6) % 7; // domingo=0 → 6; lunes=1 → 0
  const inicioDia = inicioLimaUtc(y, mo, day);
  const inicio = new Date(inicioDia.getTime() - lunesOffset * 86_400_000);
  return { inicio, fin: new Date(inicio.getTime() + 7 * 86_400_000) };
}

export function rangoMes(fecha: Date): Rango {
  const { y, mo } = partesLima(fecha);
  const inicio = inicioLimaUtc(y, mo, 1);
  const finY = mo === 11 ? y + 1 : y;
  const finMo = mo === 11 ? 0 : mo + 1;
  return { inicio, fin: inicioLimaUtc(finY, finMo, 1) };
}

export function rangoPeriodo(periodicidad: MetaPeriodicidad, fecha: Date): Rango {
  if (periodicidad === "DIARIA") return rangoDia(fecha);
  if (periodicidad === "SEMANAL") return rangoSemana(fecha);
  return rangoMes(fecha);
}

/** ¿La fecha (en hora de Lima) cae en sábado o domingo? */
export function esFinDeSemana(fecha: Date): boolean {
  const { dow } = partesLima(fecha);
  return dow === 0 || dow === 6;
}

/** Etiqueta legible del periodo en hora de Lima (para UI/exportes). */
export function etiquetaPeriodo(periodicidad: MetaPeriodicidad, fecha: Date): string {
  const { y, mo, day } = partesLima(fecha);
  const iso = (yy: number, mm: number, dd: number) => `${yy}-${String(mm + 1).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
  if (periodicidad === "DIARIA") return iso(y, mo, day);
  if (periodicidad === "MENSUAL") return `${y}-${String(mo + 1).padStart(2, "0")}`;
  const r = rangoSemana(fecha);
  const finSemana = partesLima(new Date(r.fin.getTime() - 86_400_000));
  return `${iso(partesLima(r.inicio).y, partesLima(r.inicio).mo, partesLima(r.inicio).day)} → ${iso(finSemana.y, finSemana.mo, finSemana.day)}`;
}
