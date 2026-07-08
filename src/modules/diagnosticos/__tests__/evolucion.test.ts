import { describe, expect, it } from "vitest";
import { evaluarInduccion, resolverNotaCriterio, type CondicionesInduccion, type ReglaEval } from "@/modules/diagnosticos/evolucion";

const VALOR = new Map([["AD", 4], ["A", 3], ["B", 2], ["C", 0]]);
const REGLAS: ReglaEval[] = [
  { notaCode: "B", requiereTareaIniciada: true, requiereTareaCompleta: false, requiereReunionRealizada: false, requiereReporteCompleto: false, requiereEvidencia: false, requiereConformidad: false },
  { notaCode: "A", requiereTareaIniciada: true, requiereTareaCompleta: false, requiereReunionRealizada: true, requiereReporteCompleto: false, requiereEvidencia: false, requiereConformidad: false },
  { notaCode: "AD", requiereTareaIniciada: true, requiereTareaCompleta: true, requiereReunionRealizada: true, requiereReporteCompleto: true, requiereEvidencia: true, requiereConformidad: false },
];
const cond = (p: Partial<CondicionesInduccion> = {}): CondicionesInduccion => ({ tareaIniciada: false, tareaCompleta: false, reunionRealizada: false, reporteCompleto: false, evidencia: false, conformidad: false, ...p });

describe("evolución del diagnóstico (motor puro)", () => {
  it("sin avance no cumple ninguna regla", () => {
    expect(evaluarInduccion(REGLAS, cond(), VALOR)).toBeNull();
  });
  it("tarea iniciada → B", () => {
    expect(evaluarInduccion(REGLAS, cond({ tareaIniciada: true }), VALOR)).toEqual({ notaCode: "B", valor: 2 });
  });
  it("reunión realizada (sin completar) → A", () => {
    expect(evaluarInduccion(REGLAS, cond({ tareaIniciada: true, reunionRealizada: true }), VALOR)).toEqual({ notaCode: "A", valor: 3 });
  });
  it("condiciones completas → AD", () => {
    expect(evaluarInduccion(REGLAS, cond({ tareaIniciada: true, tareaCompleta: true, reunionRealizada: true, reporteCompleto: true, evidencia: true }), VALOR)).toEqual({ notaCode: "AD", valor: 4 });
  });

  const base = { notaInicialCode: "C", valorInicial: 0, notaVigenteCode: "C", valorVigente: 0, origenActual: "DIAGNOSTICO" as const, estadoActual: "VIGENTE" as const };
  it("sube automáticamente cuando lo ganado supera lo vigente", () => {
    const r = resolverNotaCriterio({ ...base, ganado: { notaCode: "B", valor: 2 } });
    expect(r).toMatchObject({ notaCode: "B", valor: 2, origen: "AUTOMATICO", estado: "VIGENTE", cambia: true });
  });
  it("es idempotente: ganado igual a vigente no cambia", () => {
    const r = resolverNotaCriterio({ notaInicialCode: "C", valorInicial: 0, notaVigenteCode: "B", valorVigente: 2, origenActual: "AUTOMATICO", estadoActual: "VIGENTE", ganado: { notaCode: "B", valor: 2 } });
    expect(r.cambia).toBe(false);
  });
  it("no degrada: condición que desaparece marca REVISION_REQUERIDA (automática)", () => {
    const r = resolverNotaCriterio({ notaInicialCode: "C", valorInicial: 0, notaVigenteCode: "AD", valorVigente: 4, origenActual: "AUTOMATICO", estadoActual: "VIGENTE", ganado: { notaCode: "A", valor: 3 } });
    expect(r).toMatchObject({ notaCode: "AD", valor: 4, estado: "REVISION_REQUERIDA", cambia: true });
  });
  it("una nota MANUAL por encima de lo ganado no se degrada ni entra en revisión", () => {
    const r = resolverNotaCriterio({ notaInicialCode: "C", valorInicial: 0, notaVigenteCode: "AD", valorVigente: 4, origenActual: "MANUAL", estadoActual: "VIGENTE", ganado: { notaCode: "A", valor: 3 } });
    expect(r).toMatchObject({ notaCode: "AD", estado: "VIGENTE", cambia: false });
  });
});
