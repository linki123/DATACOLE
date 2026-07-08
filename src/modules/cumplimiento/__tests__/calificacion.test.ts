import { describe, expect, it } from "vitest";
import { calificarCumplimiento } from "@/modules/cumplimiento/calificacion";

describe("calificación de cumplimiento diario (puro)", () => {
  it("0 realizadas → REQUIERE_ATENCION", () => {
    expect(calificarCumplimiento(0, 4)).toBe("REQUIERE_ATENCION");
  });

  it("1..umbral-1 realizadas → EN_PROGRESO", () => {
    expect(calificarCumplimiento(1, 4)).toBe("EN_PROGRESO");
    expect(calificarCumplimiento(3, 4)).toBe("EN_PROGRESO");
  });

  it("exactamente el umbral (4) → BUENO", () => {
    expect(calificarCumplimiento(4, 4)).toBe("BUENO");
  });

  it("más que el umbral sigue BUENO (sin penalización por superar el objetivo)", () => {
    expect(calificarCumplimiento(7, 4)).toBe("BUENO");
    expect(calificarCumplimiento(50, 4)).toBe("BUENO");
  });

  it("respeta umbrales configurables distintos de 4", () => {
    expect(calificarCumplimiento(5, 6)).toBe("EN_PROGRESO");
    expect(calificarCumplimiento(6, 6)).toBe("BUENO");
  });

  it("umbral < 1 se normaliza a 1 (1 realizada ya es BUENO)", () => {
    expect(calificarCumplimiento(1, 0)).toBe("BUENO");
    expect(calificarCumplimiento(0, 0)).toBe("REQUIERE_ATENCION");
  });
});
