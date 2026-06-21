import { describe, expect, it } from "vitest";
import { nivelCarga } from "@/modules/asignaciones/semaforo";

describe("nivelCarga (máx. 50)", () => {
  it("disponible de 0 a 44", () => {
    expect(nivelCarga(0, 50)).toBe("disponible");
    expect(nivelCarga(44, 50)).toBe("disponible");
  });
  it("próximo de 45 a 49", () => {
    expect(nivelCarga(45, 50)).toBe("proximo");
    expect(nivelCarga(49, 50)).toBe("proximo");
  });
  it("completo en 50 o más", () => {
    expect(nivelCarga(50, 50)).toBe("completo");
    expect(nivelCarga(51, 50)).toBe("completo");
  });
  it("max 0 → completo", () => {
    expect(nivelCarga(0, 0)).toBe("completo");
  });
});
