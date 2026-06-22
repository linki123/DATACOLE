import { describe, expect, it } from "vitest";
import { esTerminal, puedeTransicionar } from "@/modules/tickets/estados";

describe("máquina de estados del ticket", () => {
  it("permite las transiciones válidas", () => {
    expect(puedeTransicionar("ABIERTO", "ASIGNADO")).toBe(true);
    expect(puedeTransicionar("ASIGNADO", "EN_PROGRESO")).toBe(true);
    expect(puedeTransicionar("EN_PROGRESO", "RESUELTO")).toBe(true);
    expect(puedeTransicionar("RESUELTO", "CERRADO")).toBe(true);
    expect(puedeTransicionar("RESUELTO", "EN_PROGRESO")).toBe(true); // reapertura
    expect(puedeTransicionar("ABIERTO", "CANCELADO")).toBe(true);
    expect(puedeTransicionar("EN_PROGRESO", "CANCELADO")).toBe(true);
  });
  it("rechaza transiciones incompatibles", () => {
    expect(puedeTransicionar("ABIERTO", "CERRADO")).toBe(false);
    expect(puedeTransicionar("ABIERTO", "RESUELTO")).toBe(false);
    expect(puedeTransicionar("CERRADO", "EN_PROGRESO")).toBe(false);
    expect(puedeTransicionar("CANCELADO", "ABIERTO")).toBe(false);
    expect(puedeTransicionar("RESUELTO", "CANCELADO")).toBe(false);
  });
  it("identifica estados terminales", () => {
    expect(esTerminal("CERRADO")).toBe(true);
    expect(esTerminal("CANCELADO")).toBe(true);
    expect(esTerminal("RESUELTO")).toBe(false);
  });
});
