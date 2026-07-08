import { describe, expect, it } from "vitest";
import {
  celdasMes,
  celdasSemana,
  fechaBaseDesde,
  finDesdeResize,
  limaDayKey,
  limaHoraLabel,
  limaISODesdeMinutos,
  localLimaToISO,
  isoToLocalLima,
  minutosDesdeY,
  navegar,
  posicionEvento,
  PX_POR_HORA,
  rangoDesdeMinutos,
  rangoVista,
} from "@/modules/agenda/vista";

describe("vista del calendario (Lima, puro)", () => {
  it("limaDayKey usa hora de Lima (UTC−5): 03:00Z del día 2 sigue siendo día 1 en Lima", () => {
    // 2026-06-02T03:00:00Z = 2026-06-01 22:00 Lima
    expect(limaDayKey(new Date("2026-06-02T03:00:00Z"))).toBe("2026-06-01");
    expect(limaHoraLabel(new Date("2026-06-02T03:00:00Z"))).toBe("22:00");
  });

  it("rango de día es [00:00 Lima, +24h) en UTC (05:00Z a 05:00Z+1)", () => {
    const base = fechaBaseDesde("2026-06-15", new Date());
    const r = rangoVista("dia", base);
    expect(r.inicio.toISOString()).toBe("2026-06-15T05:00:00.000Z");
    expect(r.fin.toISOString()).toBe("2026-06-16T05:00:00.000Z");
  });

  it("la semana empieza en lunes (Lima)", () => {
    // 2026-06-17 es miércoles → la semana arranca el lunes 2026-06-15.
    const base = fechaBaseDesde("2026-06-17", new Date());
    expect(celdasSemana(base)[0]).toBe("2026-06-15");
    expect(celdasSemana(base)[6]).toBe("2026-06-21");
  });

  it("la cuadrícula del mes tiene 42 celdas y marca las del mes", () => {
    const base = fechaBaseDesde("2026-06-10", new Date());
    const celdas = celdasMes(base);
    expect(celdas).toHaveLength(42);
    expect(celdas.some((c) => c.key === "2026-06-01" && c.inMonth)).toBe(true);
    expect(celdas.some((c) => c.key === "2026-06-30" && c.inMonth)).toBe(true);
    // junio 2026 empieza en lunes → primera celda es 2026-06-01.
    expect(celdas[0].key).toBe("2026-06-01");
  });

  it("navegar avanza/retrocede según la vista", () => {
    const base = fechaBaseDesde("2026-06-15", new Date());
    expect(navegar("dia", base, 1)).toBe("2026-06-16");
    expect(navegar("dia", base, -1)).toBe("2026-06-14");
    expect(navegar("semana", base, 1)).toBe("2026-06-22");
    expect(navegar("mes", base, 1)).toBe("2026-07-01");
    expect(navegar("mes", base, -1)).toBe("2026-05-01");
  });

  it("conversión datetime-local (Lima) ↔ ISO es coherente", () => {
    const iso = localLimaToISO("2026-06-15T09:30");
    expect(iso).toBe("2026-06-15T14:30:00.000Z"); // 09:30 Lima = 14:30 UTC
    expect(isoToLocalLima(iso)).toBe("2026-06-15T09:30");
  });

  it("fechaBaseDesde inválida o vacía cae en 'ahora'", () => {
    const ahora = new Date("2026-03-04T12:00:00Z");
    expect(limaDayKey(fechaBaseDesde(undefined, ahora))).toBe("2026-03-04");
    expect(limaDayKey(fechaBaseDesde("no-fecha", ahora))).toBe("2026-03-04");
  });
});

describe("rejilla horaria (puro)", () => {
  it("minutosDesdeY mapea píxeles a minutos del día con snap de 15", () => {
    expect(minutosDesdeY(0)).toBe(7 * 60); // borde superior = HORA_INICIO
    expect(minutosDesdeY(PX_POR_HORA)).toBe(8 * 60); // 1 hora
    expect(minutosDesdeY(PX_POR_HORA / 2)).toBe(7 * 60 + 30); // media hora
  });

  it("rangoDesdeMinutos: clic simple usa duración por defecto (1 h); arrastre usa el rango", () => {
    const clic = rangoDesdeMinutos("2026-06-15", 540, 540); // 09:00 Lima
    expect(clic.inicio).toBe("2026-06-15T14:00:00.000Z"); // 09:00 Lima = 14:00 UTC
    expect(clic.fin).toBe("2026-06-15T15:00:00.000Z"); // +1 h

    const rango = rangoDesdeMinutos("2026-06-15", 540, 660); // arrastra 09:00 → 11:00
    expect(rango.inicio).toBe("2026-06-15T14:00:00.000Z");
    expect(rango.fin).toBe("2026-06-15T16:00:00.000Z");
  });

  it("posicionEvento ubica el evento por hora y duración", () => {
    const { top, alto } = posicionEvento("2026-06-15T14:00:00Z", "2026-06-15T15:00:00Z"); // 09:00–10:00 Lima
    expect(top).toBe(2 * PX_POR_HORA); // (09 − 07) h
    expect(alto).toBe(PX_POR_HORA); // 1 h
  });

  it("finDesdeResize cambia la duración manteniendo el inicio", () => {
    // inicio 09:00 Lima; arrastrar el borde a la franja de las 11:00 (y = 4 h * PX)
    const fin = finDesdeResize("2026-06-15T14:00:00Z", 4 * PX_POR_HORA, "2026-06-15");
    expect(fin).toBe("2026-06-15T16:00:00.000Z"); // 11:00 Lima
  });

  it("limaISODesdeMinutos convierte minutos del día (Lima) a ISO UTC", () => {
    expect(limaISODesdeMinutos("2026-06-15", 9 * 60 + 30)).toBe("2026-06-15T14:30:00.000Z");
  });
});
