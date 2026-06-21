import { describe, expect, it } from "vitest";
import {
  calcularResultado,
  nivelParaPorcentaje,
  round2,
  validarRangos,
  valorMaximoEscala,
  type RangoItem,
} from "@/modules/diagnosticos/calculo";

const RANGOS: RangoItem[] = [
  { code: "CRITICO", nombre: "Crítico", min: 0, max: 49.99, orden: 4 },
  { code: "REGULAR", nombre: "Regular", min: 50, max: 74.99, orden: 3 },
  { code: "BUENO", nombre: "Bueno", min: 75, max: 89.99, orden: 2 },
  { code: "EXCELENTE", nombre: "Excelente", min: 90, max: 100, orden: 1 },
];

describe("valorMaximoEscala", () => {
  it("toma el mayor valor de la escala (no asume 4)", () => {
    expect(valorMaximoEscala([{ valor: 0 }, { valor: 2 }, { valor: 3 }, { valor: 4 }])).toBe(4);
    expect(valorMaximoEscala([{ valor: 0 }, { valor: 5 }, { valor: 10 }])).toBe(10);
  });
});

describe("calcularResultado (ponderado)", () => {
  it("pondera por peso del criterio", () => {
    // valorMax 4. Criterio peso 1 con AD(4) y criterio peso 3 con C(0):
    // aportes = (4/4)*1 + (0/4)*3 = 1 + 0 = 1; sumaPesos = 4; % = 1/4*100 = 25
    const r = calcularResultado(
      [
        { pesoCriterio: 1, valorCalificacion: 4 },
        { pesoCriterio: 3, valorCalificacion: 0 },
      ],
      4,
    );
    expect(r.porcentaje).toBe(25);
    expect(r.puntajeObtenido).toBe(4); // 4*1 + 0*3
    expect(r.puntajeMaximo).toBe(16); // 4*(1+3)
  });

  it("todos en el máximo → 100%", () => {
    const r = calcularResultado(
      [
        { pesoCriterio: 2, valorCalificacion: 4 },
        { pesoCriterio: 5, valorCalificacion: 4 },
      ],
      4,
    );
    expect(r.porcentaje).toBe(100);
  });

  it("funciona con una escala cuyo máximo no es 4", () => {
    // valorMax 10. Un criterio peso 1 con valor 5 → 50%
    const r = calcularResultado([{ pesoCriterio: 1, valorCalificacion: 5 }], 10);
    expect(r.porcentaje).toBe(50);
  });

  it("rechaza valorMax no positivo y suma de pesos cero", () => {
    expect(() => calcularResultado([{ pesoCriterio: 1, valorCalificacion: 1 }], 0)).toThrow();
    expect(() => calcularResultado([{ pesoCriterio: 0, valorCalificacion: 1 }], 4)).toThrow();
  });
});

describe("validarRangos", () => {
  it("acepta un conjunto continuo 0-100 sin huecos", () => {
    expect(validarRangos(RANGOS)).toEqual({ ok: true });
  });

  it("rechaza huecos (89-90)", () => {
    const conHueco = RANGOS.map((r) => (r.code === "BUENO" ? { ...r, max: 89 } : r));
    expect(validarRangos(conHueco).ok).toBe(false);
  });

  it("rechaza solapes", () => {
    const conSolape = RANGOS.map((r) => (r.code === "REGULAR" ? { ...r, max: 80 } : r));
    expect(validarRangos(conSolape).ok).toBe(false);
  });

  it("rechaza si no cubre 0 o 100", () => {
    expect(validarRangos(RANGOS.filter((r) => r.code !== "CRITICO")).ok).toBe(false);
    expect(validarRangos(RANGOS.filter((r) => r.code !== "EXCELENTE")).ok).toBe(false);
  });

  it("rechaza un conjunto vacío", () => {
    expect(validarRangos([]).ok).toBe(false);
  });
});

describe("nivelParaPorcentaje (límites decimales)", () => {
  it("ubica los porcentajes en el rango correcto", () => {
    expect(nivelParaPorcentaje(0, RANGOS)?.code).toBe("CRITICO");
    expect(nivelParaPorcentaje(49.99, RANGOS)?.code).toBe("CRITICO");
    expect(nivelParaPorcentaje(50, RANGOS)?.code).toBe("REGULAR");
    expect(nivelParaPorcentaje(74.99, RANGOS)?.code).toBe("REGULAR");
    expect(nivelParaPorcentaje(75, RANGOS)?.code).toBe("BUENO");
    expect(nivelParaPorcentaje(89.99, RANGOS)?.code).toBe("BUENO");
    expect(nivelParaPorcentaje(90, RANGOS)?.code).toBe("EXCELENTE");
    expect(nivelParaPorcentaje(100, RANGOS)?.code).toBe("EXCELENTE");
  });

  it("redondea a dos decimales antes de ubicar", () => {
    expect(round2(49.994)).toBe(49.99);
    expect(round2(49.996)).toBe(50);
    expect(nivelParaPorcentaje(49.994, RANGOS)?.code).toBe("CRITICO");
    expect(nivelParaPorcentaje(49.996, RANGOS)?.code).toBe("REGULAR");
  });
});
