import { describe, expect, it } from "vitest";
import { estadoProgreso, PROGRESO_LABEL, PROGRESO_TONO } from "@/lib/progress";

describe("estadoProgreso (umbrales de inducciones/tareas)", () => {
  it("0% → no iniciada (gris)", () => {
    expect(estadoProgreso(0)).toBe("no_iniciada");
    expect(PROGRESO_TONO[estadoProgreso(0)]).toBe("gris");
  });
  it("1–49% → avance bajo (rojo)", () => {
    expect(estadoProgreso(1)).toBe("avance_bajo");
    expect(estadoProgreso(49)).toBe("avance_bajo");
    expect(PROGRESO_TONO.avance_bajo).toBe("rojo");
  });
  it("50–99% → en progreso (ámbar)", () => {
    expect(estadoProgreso(50)).toBe("en_progreso");
    expect(estadoProgreso(99)).toBe("en_progreso");
    expect(PROGRESO_TONO.en_progreso).toBe("ambar");
  });
  it("100% → completada (verde)", () => {
    expect(estadoProgreso(100)).toBe("completada");
    expect(PROGRESO_TONO.completada).toBe("verde");
  });
  it("null → no agregada", () => {
    expect(estadoProgreso(null)).toBe("no_agregada");
  });
  it("vencida prevalece sobre el porcentaje si < 100", () => {
    expect(estadoProgreso(0, { vencida: true })).toBe("vencida");
    expect(estadoProgreso(80, { vencida: true })).toBe("vencida");
    expect(PROGRESO_TONO.vencida).toBe("rojo");
  });
  it("vencida NO aplica si está completa", () => {
    expect(estadoProgreso(100, { vencida: true })).toBe("completada");
  });
  it("cada estado tiene una etiqueta textual (no depende solo del color)", () => {
    for (const e of ["no_agregada", "no_iniciada", "avance_bajo", "en_progreso", "completada", "vencida"] as const) {
      expect(PROGRESO_LABEL[e].length).toBeGreaterThan(0);
    }
  });
});
