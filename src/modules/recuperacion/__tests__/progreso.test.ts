import { describe, expect, it } from "vitest";
import { promedioPonderado } from "@/modules/recuperacion/progreso";

describe("promedioPonderado", () => {
  it("promedia ponderando por peso", () => {
    // (100*1 + 0*3) / 4 = 25
    expect(promedioPonderado([{ valor: 100, peso: 1 }, { valor: 0, peso: 3 }])).toBe(25);
  });

  it("con pesos iguales equivale al promedio simple", () => {
    expect(promedioPonderado([{ valor: 50, peso: 1 }, { valor: 100, peso: 1 }])).toBe(75);
  });

  it("sin pesos positivos devuelve 0", () => {
    expect(promedioPonderado([])).toBe(0);
    expect(promedioPonderado([{ valor: 80, peso: 0 }])).toBe(0);
  });

  it("redondea a dos decimales", () => {
    // (100*1 + 0*1 + 0*1)/3 = 33.333... → 33.33
    expect(promedioPonderado([{ valor: 100, peso: 1 }, { valor: 0, peso: 1 }, { valor: 0, peso: 1 }])).toBe(33.33);
  });
});
