import { describe, expect, it } from "vitest";
import { evaluarFlujoInduccion, pasosFlujo, type FlujoInput } from "@/modules/recuperacion/flujo-induccion";

const AHORA = new Date("2026-06-24T12:00:00Z");
const base: FlujoInput = {
  reunionEstado: null,
  reunionRealizada: false,
  reporteCompleto: false,
  progresoTareas: 0,
  proximaFecha: null,
};

describe("flujo de inducción: siguiente acción lógica", () => {
  it("sin reunión → AGENDAR_REUNION", () => {
    expect(evaluarFlujoInduccion(base, AHORA).siguiente).toBe("AGENDAR_REUNION");
  });
  it("reunión programada → CONFIRMAR_O_REPROGRAMAR", () => {
    expect(evaluarFlujoInduccion({ ...base, reunionEstado: "PROGRAMADA" }, AHORA).siguiente).toBe("CONFIRMAR_O_REPROGRAMAR");
  });
  it("reunión confirmada → REGISTRAR_REALIZACION", () => {
    expect(evaluarFlujoInduccion({ ...base, reunionEstado: "CONFIRMADA" }, AHORA).siguiente).toBe("REGISTRAR_REALIZACION");
  });
  it("reunión realizada sin reporte → COMPLETAR_REPORTE", () => {
    expect(evaluarFlujoInduccion({ ...base, reunionRealizada: true }, AHORA).siguiente).toBe("COMPLETAR_REPORTE");
  });
  it("reporte completo con tareas pendientes → CONTINUAR_TAREAS", () => {
    expect(evaluarFlujoInduccion({ ...base, reporteCompleto: true, progresoTareas: 60 }, AHORA).siguiente).toBe("CONTINUAR_TAREAS");
  });
  it("reporte completo + tareas 100 → COMPLETADA / NINGUNA", () => {
    const r = evaluarFlujoInduccion({ ...base, reporteCompleto: true, progresoTareas: 100 }, AHORA);
    expect(r.etapa).toBe("COMPLETADA");
    expect(r.siguiente).toBe("NINGUNA");
  });
  it("marca vencida si la próxima fecha pasó y no está completada", () => {
    const r = evaluarFlujoInduccion({ ...base, reunionEstado: "PROGRAMADA", proximaFecha: new Date("2026-06-20T12:00:00Z") }, AHORA);
    expect(r.vencida).toBe(true);
  });
  it("no marca vencida si está completada aunque la fecha pasó", () => {
    const r = evaluarFlujoInduccion({ ...base, reporteCompleto: true, progresoTareas: 100, proximaFecha: new Date("2026-06-20T12:00:00Z") }, AHORA);
    expect(r.vencida).toBe(false);
  });
  it("pasosFlujo refleja las etapas cubiertas", () => {
    expect(pasosFlujo("COMPLETADA")).toEqual({ reunion: true, reporte: true, completada: true });
    expect(pasosFlujo("POR_AGENDAR").reunion).toBe(false);
    expect(pasosFlujo("POR_REPORTAR").reunion).toBe(true);
  });
});
