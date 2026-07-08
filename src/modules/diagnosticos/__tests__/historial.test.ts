import { describe, expect, it } from "vitest";
import { construirHistorial, type RevisionFinalizada } from "@/modules/diagnosticos/historial";
import type { DetalleActual } from "@/modules/diagnosticos/comparacion";

const ESCALA = [{ code: "AD", valor: 4 }, { code: "A", valor: 3 }, { code: "B", valor: 2 }, { code: "C", valor: 0 }];
const det = (criterioCode: string, calificacionCode: string | null): DetalleActual => ({ criterioCode, criterioNombre: criterioCode, moduloCode: "FIN", moduloNombre: "Finanzas", calificacionCode });

function rev(id: string, anteriorId: string | null, notas: Record<string, string | null>, extra?: Partial<RevisionFinalizada>): RevisionFinalizada {
  return {
    id, finalizadoAt: new Date(`2026-01-0${id.slice(-1)}`), porcentaje: 50, nivelCode: "REGULAR", nivelNombre: "Regular",
    finalizadoPorUserId: null, diagnosticoAnteriorId: anteriorId, escala: ESCALA,
    detalles: Object.entries(notas).map(([c, n]) => det(c, n)), ...extra,
  };
}

describe("construirHistorial (puro)", () => {
  it("la primera revisión no tiene base (esPrimero) y no acumula cambios", () => {
    const items = construirHistorial([rev("r1", null, { PAGOS: "C", FACT: "B", ASIS: "A" })], new Map());
    expect(items[0]).toMatchObject({ esPrimero: true, mejoras: 0, retrocesos: 0, sinCambios: 0 });
  });

  it("encadena cada revisión con la anterior (ejemplo del requerimiento)", () => {
    const r1 = rev("r1", null, { PAGOS: "C", FACT: "B", ASIS: "A" });
    const r2 = rev("r2", "r1", { PAGOS: "AD", FACT: "A", ASIS: "A" }); // pagos C→AD, fact B→A (mejoras); asis A→A
    const r3 = rev("r3", "r2", { PAGOS: "AD", FACT: "A", ASIS: "A" }); // sin cambios
    const [, i2, i3] = construirHistorial([r1, r2, r3], new Map());
    expect(i2).toMatchObject({ esPrimero: false, mejoras: 2, retrocesos: 0, sinCambios: 1 });
    expect(i3).toMatchObject({ esPrimero: false, mejoras: 0, retrocesos: 0, sinCambios: 3 });
  });

  it("detecta retrocesos frente a la base", () => {
    const r1 = rev("r1", null, { PAGOS: "AD" });
    const r2 = rev("r2", "r1", { PAGOS: "B" }); // AD(4) → B(2): empeoró
    const [, i2] = construirHistorial([r1, r2], new Map());
    expect(i2).toMatchObject({ mejoras: 0, retrocesos: 1, sinCambios: 0 });
  });

  it("si falta diagnosticoAnteriorId usa la finalizada previa en orden", () => {
    const r1 = rev("r1", null, { PAGOS: "C" });
    const r2 = rev("r2", null, { PAGOS: "AD" }); // sin base explícita → compara con r1
    const [, i2] = construirHistorial([r1, r2], new Map());
    expect(i2).toMatchObject({ esPrimero: false, mejoras: 1 });
  });

  it("resuelve el autor por userId", () => {
    const r = rev("r1", null, { PAGOS: "C" }, { finalizadoPorUserId: "u1" });
    const [i] = construirHistorial([r], new Map([["u1", "Ana"]]));
    expect(i.autorNombre).toBe("Ana");
  });
});
