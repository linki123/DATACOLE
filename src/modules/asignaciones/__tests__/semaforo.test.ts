import { describe, expect, it } from "vitest";
import { nivelCarga, UMBRAL_PROXIMO_DEFAULT } from "@/modules/asignaciones/semaforo";

const U = UMBRAL_PROXIMO_DEFAULT; // 90

describe("nivelCarga (máx. 50, umbral por defecto 90%)", () => {
  it("disponible de 0 a 44", () => {
    expect(nivelCarga(0, 50, U)).toBe("disponible");
    expect(nivelCarga(44, 50, U)).toBe("disponible");
  });
  it("próximo de 45 a 49", () => {
    expect(nivelCarga(45, 50, U)).toBe("proximo");
    expect(nivelCarga(49, 50, U)).toBe("proximo");
  });
  it("completo en 50 o más", () => {
    expect(nivelCarga(50, 50, U)).toBe("completo");
    expect(nivelCarga(51, 50, U)).toBe("completo");
  });
  it("max 0 → completo", () => {
    expect(nivelCarga(0, 0, U)).toBe("completo");
  });
});

describe("nivelCarga con umbral configurable", () => {
  it("umbral 80% sobre máx. 50 → próximo desde 40", () => {
    expect(nivelCarga(39, 50, 80)).toBe("disponible");
    expect(nivelCarga(40, 50, 80)).toBe("proximo");
    expect(nivelCarga(49, 50, 80)).toBe("proximo");
    expect(nivelCarga(50, 50, 80)).toBe("completo");
  });
  it("umbral 50% sobre máx. 10 → próximo desde 5", () => {
    expect(nivelCarga(4, 10, 50)).toBe("disponible");
    expect(nivelCarga(5, 10, 50)).toBe("proximo");
    expect(nivelCarga(10, 10, 50)).toBe("completo");
  });
});
