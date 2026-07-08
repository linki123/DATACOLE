import { describe, expect, it } from "vitest";
import { compararDiagnostico, type DetalleActual } from "@/modules/diagnosticos/comparacion";

const VALOR = new Map([["AD", 4], ["A", 3], ["B", 2], ["C", 0]]);
const d = (criterioCode: string, criterioNombre: string, calificacionCode: string | null, modulo = "FIN"): DetalleActual => ({ criterioCode, criterioNombre, moduloCode: modulo, moduloNombre: "Finanzas", calificacionCode });

describe("comparación de diagnósticos (puro)", () => {
  it("detecta mejora, retroceso, sin cambios, nuevo y sin evaluar", () => {
    const actuales = [d("PAGOS", "Otros pagos", "AD"), d("FACT", "Facturación", "A"), d("ASIS", "Asistencia", "A"), d("BAJA", "Bajó", "B"), d("NUEVO", "Criterio nuevo", "B"), d("PEND", "Pendiente", null)];
    const anterior = new Map<string, string | null>([["PAGOS", "C"], ["FACT", "B"], ["ASIS", "A"], ["BAJA", "AD"], ["PEND", "C"]]);
    const { criterios, totales } = compararDiagnostico(actuales, anterior, VALOR);

    const byCode = new Map(criterios.map((c) => [c.criterioCode, c]));
    expect(byCode.get("PAGOS")).toMatchObject({ notaAnterior: "C", notaActual: "AD", diff: 4, estado: "MEJORO" });
    expect(byCode.get("FACT")).toMatchObject({ estado: "MEJORO", diff: 1 });
    expect(byCode.get("ASIS")).toMatchObject({ estado: "SIN_CAMBIOS", diff: 0 });
    expect(byCode.get("BAJA")).toMatchObject({ estado: "EMPEORO", diff: -2 });
    expect(byCode.get("NUEVO")).toMatchObject({ estado: "NUEVO", notaAnterior: null });
    expect(byCode.get("PEND")).toMatchObject({ estado: "SIN_EVALUAR", notaActual: null });

    expect(totales).toEqual({ mejorados: 2, empeorados: 1, sinCambios: 1, nuevos: 1, sinEvaluar: 1 });
  });

  it("agrupa por módulo con conteos", () => {
    const { modulos } = compararDiagnostico([d("A1", "A1", "AD", "M1"), d("A2", "A2", "B", "M1"), d("B1", "B1", "A", "M2")], new Map([["A1", "C"], ["A2", "B"], ["B1", "A"]]), VALOR);
    const m1 = modulos.find((m) => m.code === "M1")!;
    expect(m1.criterios).toHaveLength(2);
    expect(m1.mejoras).toBe(1);
    expect(m1.sinCambios).toBe(1);
  });
});
