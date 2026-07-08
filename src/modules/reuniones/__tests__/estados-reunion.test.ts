import { describe, expect, it } from "vitest";
import { puedeConfirmar, puedeReprogramar, puedeTransicionarReunion } from "@/modules/reuniones/estados-reunion";

describe("máquina de estados de reuniones", () => {
  it("PROGRAMADA puede confirmarse, cancelarse o realizarse", () => {
    expect(puedeTransicionarReunion("PROGRAMADA", "CONFIRMADA")).toBe(true);
    expect(puedeTransicionarReunion("PROGRAMADA", "CANCELADA")).toBe(true);
    expect(puedeTransicionarReunion("PROGRAMADA", "REALIZADA")).toBe(true);
  });
  it("CONFIRMADA puede realizarse o cancelarse", () => {
    expect(puedeTransicionarReunion("CONFIRMADA", "REALIZADA")).toBe(true);
    expect(puedeTransicionarReunion("CONFIRMADA", "CANCELADA")).toBe(true);
  });
  it("una CANCELADA no puede realizarse directamente", () => {
    expect(puedeTransicionarReunion("CANCELADA", "REALIZADA")).toBe(false);
  });
  it("una REALIZADA no puede volver a programada por vía normal", () => {
    expect(puedeTransicionarReunion("REALIZADA", "PROGRAMADA")).toBe(false);
    expect(puedeTransicionarReunion("REALIZADA", "CONFIRMADA")).toBe(false);
  });
  it("reprogramar es válido salvo en estados terminales", () => {
    expect(puedeReprogramar("PROGRAMADA")).toBe(true);
    expect(puedeReprogramar("CONFIRMADA")).toBe(true);
    expect(puedeReprogramar("REALIZADA")).toBe(false);
    expect(puedeReprogramar("CANCELADA")).toBe(false);
  });
  it("confirmar es válido desde PROGRAMADA/REPROGRAMADA", () => {
    expect(puedeConfirmar("PROGRAMADA")).toBe(true);
    expect(puedeConfirmar("REPROGRAMADA")).toBe(true);
    expect(puedeConfirmar("REALIZADA")).toBe(false);
  });
});
