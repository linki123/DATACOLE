import { describe, expect, it } from "vitest";
import { rangoDia, rangoSemana, rangoMes, esFinDeSemana, etiquetaPeriodo } from "@/modules/metas/periodo";

const LIMA = 5 * 60 * 60 * 1000;
const dowLima = (d: Date) => new Date(d.getTime() - LIMA).getUTCDay();
const dayLima = (d: Date) => new Date(d.getTime() - LIMA).getUTCDate();

describe("periodos de metas (America/Lima)", () => {
  // 2026-06-24 15:00Z = miércoles ~10:00 Lima.
  const miercoles = new Date("2026-06-24T15:00:00Z");

  it("día: inicia a las 00:00 de Lima (05:00 UTC) y dura 24h, conteniendo la fecha", () => {
    const { inicio, fin } = rangoDia(miercoles);
    expect(inicio.getTime()).toBeLessThanOrEqual(miercoles.getTime());
    expect(fin.getTime()).toBeGreaterThan(miercoles.getTime());
    expect(fin.getTime() - inicio.getTime()).toBe(86_400_000);
    expect(inicio.getUTCHours()).toBe(5); // 00:00 Lima
  });

  it("semana: lunes 00:00 Lima → lunes siguiente (7 días), conteniendo la fecha", () => {
    const { inicio, fin } = rangoSemana(miercoles);
    expect(dowLima(inicio)).toBe(1); // lunes
    expect(fin.getTime() - inicio.getTime()).toBe(7 * 86_400_000);
    expect(inicio.getTime()).toBeLessThanOrEqual(miercoles.getTime());
    expect(fin.getTime()).toBeGreaterThan(miercoles.getTime());
  });

  it("semana: un domingo cuenta dentro de la semana que empezó el lunes anterior", () => {
    const domingo = new Date("2026-06-28T20:00:00Z"); // domingo ~15:00 Lima
    const { inicio, fin } = rangoSemana(domingo);
    expect(dowLima(inicio)).toBe(1);
    expect(domingo.getTime()).toBeGreaterThanOrEqual(inicio.getTime());
    expect(domingo.getTime()).toBeLessThan(fin.getTime());
  });

  it("mes: inicia el día 1 de Lima", () => {
    const { inicio, fin } = rangoMes(miercoles);
    expect(dayLima(inicio)).toBe(1);
    expect(fin.getTime()).toBeGreaterThan(inicio.getTime());
  });

  it("instante justo después de medianoche Lima pertenece al nuevo día", () => {
    // 2026-06-24T05:00:00Z = 00:00 Lima del 24 → su día empieza ahí.
    const medianocheLima = new Date("2026-06-24T05:00:00Z");
    const { inicio } = rangoDia(medianocheLima);
    expect(inicio.getTime()).toBe(medianocheLima.getTime());
  });

  it("detecta fin de semana en hora de Lima", () => {
    expect(esFinDeSemana(new Date("2026-06-28T18:00:00Z"))).toBe(true); // domingo
    expect(esFinDeSemana(miercoles)).toBe(false);
  });

  it("etiqueta de periodo legible", () => {
    expect(etiquetaPeriodo("MENSUAL", miercoles)).toBe("2026-06");
    expect(etiquetaPeriodo("DIARIA", miercoles)).toBe("2026-06-24");
  });
});
