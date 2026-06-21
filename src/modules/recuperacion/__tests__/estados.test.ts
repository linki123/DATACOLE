import { describe, expect, it } from "vitest";
import { esEstadoVigente, puedeTransicionar } from "@/modules/recuperacion/estados";

describe("máquina de estados del plan", () => {
  it("permite las transiciones válidas", () => {
    expect(puedeTransicionar("ABIERTO", "EN_PROGRESO")).toBe(true);
    expect(puedeTransicionar("ABIERTO", "CANCELADO")).toBe(true);
    expect(puedeTransicionar("EN_PROGRESO", "CERRADO")).toBe(true);
    expect(puedeTransicionar("EN_PROGRESO", "CANCELADO")).toBe(true);
  });

  it("rechaza transiciones incompatibles", () => {
    expect(puedeTransicionar("ABIERTO", "CERRADO")).toBe(false);
    expect(puedeTransicionar("CERRADO", "EN_PROGRESO")).toBe(false);
    expect(puedeTransicionar("CANCELADO", "ABIERTO")).toBe(false);
    expect(puedeTransicionar("CERRADO", "CANCELADO")).toBe(false);
  });

  it("vigente solo para ABIERTO y EN_PROGRESO", () => {
    expect(esEstadoVigente("ABIERTO")).toBe(true);
    expect(esEstadoVigente("EN_PROGRESO")).toBe(true);
    expect(esEstadoVigente("CERRADO")).toBe(false);
    expect(esEstadoVigente("CANCELADO")).toBe(false);
  });
});
