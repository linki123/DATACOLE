import { describe, expect, it } from "vitest";
import { evaluarMeta } from "@/modules/metas/calculo";

describe("evaluación de metas", () => {
  it("4 reuniones agendadas con objetivo 4 → CUMPLIDA al 100%", () => {
    const r = evaluarMeta({ tipo: "CANTIDAD", alcanzado: 4, objetivo: 4, periodoCerrado: false });
    expect(r.estado).toBe("CUMPLIDA");
    expect(r.porcentaje).toBe(100);
    expect(r.diferencia).toBe(0);
  });

  it("rango 10–15 (obj 15): dentro del rango es CUMPLIDA, diferencia 0", () => {
    const r = evaluarMeta({ tipo: "RANGO", alcanzado: 12, min: 10, objetivo: 15, max: 15, periodoCerrado: true });
    expect(r.estado).toBe("CUMPLIDA");
    expect(r.diferencia).toBe(0);
    expect(r.porcentaje).toBe(80);
  });

  it("rango: superar el máximo es CUMPLIDA con excedente, porcentaje > 100", () => {
    const r = evaluarMeta({ tipo: "RANGO", alcanzado: 18, min: 10, objetivo: 15, max: 15, periodoCerrado: true });
    expect(r.estado).toBe("CUMPLIDA");
    expect(r.diferencia).toBe(3); // excedente informativo
    expect(r.porcentaje).toBe(120); // no se limita a 100
  });

  it("rango: por debajo del mínimo en periodo cerrado → NO_CUMPLIDA", () => {
    const r = evaluarMeta({ tipo: "RANGO", alcanzado: 8, min: 10, objetivo: 15, max: 15, periodoCerrado: true });
    expect(r.estado).toBe("NO_CUMPLIDA");
    expect(r.diferencia).toBe(-2); // falta para el mínimo
  });

  it("cantidad en progreso (periodo abierto) según umbral de riesgo", () => {
    expect(evaluarMeta({ tipo: "CANTIDAD", alcanzado: 2, objetivo: 4, periodoCerrado: false }).estado).toBe("EN_PROGRESO");
    expect(evaluarMeta({ tipo: "CANTIDAD", alcanzado: 1, objetivo: 4, periodoCerrado: false }).estado).toBe("EN_RIESGO");
    expect(evaluarMeta({ tipo: "CANTIDAD", alcanzado: 2, objetivo: 4, periodoCerrado: true }).estado).toBe("NO_CUMPLIDA");
  });

  it("sin datos → SIN_DATOS; no aplica → NO_APLICA", () => {
    expect(evaluarMeta({ tipo: "CANTIDAD", alcanzado: null, objetivo: 4, periodoCerrado: false }).estado).toBe("SIN_DATOS");
    expect(evaluarMeta({ tipo: "CANTIDAD", alcanzado: 0, objetivo: 4, periodoCerrado: false, noAplica: true }).estado).toBe("NO_APLICA");
  });

  it("indicador sin objetivo → NO_APLICA (informativo)", () => {
    expect(evaluarMeta({ tipo: "INDICADOR", alcanzado: 42, periodoCerrado: false }).estado).toBe("NO_APLICA");
  });

  it("resultado superior al objetivo muestra porcentaje > 100", () => {
    const r = evaluarMeta({ tipo: "CANTIDAD", alcanzado: 6, objetivo: 4, periodoCerrado: true });
    expect(r.porcentaje).toBe(150);
    expect(r.estado).toBe("CUMPLIDA");
  });
});
