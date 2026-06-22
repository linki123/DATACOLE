import { describe, expect, it } from "vitest";
import { estadoInduccion, reporteMinimoValido, type ReporteMinimoCampos } from "@/modules/recuperacion/induccion-estado";

const AHORA = new Date("2026-06-22T00:00:00Z");

const reporteCompleto: ReporteMinimoCampos = {
  responsableUserId: "u1",
  registroHelpdesk: "HD-123",
  capturaUrl: "https://x/captura.png",
  grabacionUrl: null,
  acuerdosCierre: "Acuerdos",
  proximaAccion: "Seguimiento",
  proximaFecha: new Date("2026-07-01T00:00:00Z"),
};

describe("reporteMinimoValido (evidencia mínima)", () => {
  it("válido con captura (sin grabación)", () => {
    expect(reporteMinimoValido(reporteCompleto)).toBe(true);
  });
  it("válido con grabación (sin captura)", () => {
    expect(reporteMinimoValido({ ...reporteCompleto, capturaUrl: null, grabacionUrl: "https://x/rec" })).toBe(true);
  });
  it("inválido si falta captura Y grabación", () => {
    expect(reporteMinimoValido({ ...reporteCompleto, capturaUrl: null, grabacionUrl: null })).toBe(false);
  });
  it("inválido si falta helpdesk, acuerdos, próxima acción o fecha", () => {
    expect(reporteMinimoValido({ ...reporteCompleto, registroHelpdesk: null })).toBe(false);
    expect(reporteMinimoValido({ ...reporteCompleto, acuerdosCierre: " " })).toBe(false);
    expect(reporteMinimoValido({ ...reporteCompleto, proximaAccion: null })).toBe(false);
    expect(reporteMinimoValido({ ...reporteCompleto, proximaFecha: null })).toBe(false);
  });
  it("inválido si no hay reporte", () => {
    expect(reporteMinimoValido(null)).toBe(false);
  });
});

describe("estadoInduccion", () => {
  it("PENDIENTE en 0% sin reporte", () => {
    expect(estadoInduccion({ progreso: 0, reporte: null, proximaFecha: null, ahora: AHORA })).toBe("PENDIENTE");
  });
  it("EN_PROGRESO con avance parcial", () => {
    expect(estadoInduccion({ progreso: 40, reporte: null, proximaFecha: null, ahora: AHORA })).toBe("EN_PROGRESO");
  });
  it("EN_PROGRESO si hay reporte aunque progreso 0", () => {
    expect(estadoInduccion({ progreso: 0, reporte: reporteCompleto, proximaFecha: reporteCompleto.proximaFecha, ahora: AHORA })).toBe("EN_PROGRESO");
  });
  it("COMPLETADA solo con 100% Y reporte mínimo válido", () => {
    expect(estadoInduccion({ progreso: 100, reporte: reporteCompleto, proximaFecha: reporteCompleto.proximaFecha, ahora: AHORA })).toBe("COMPLETADA");
  });
  it("100% SIN reporte mínimo NO completa (queda en proceso)", () => {
    expect(estadoInduccion({ progreso: 100, reporte: null, proximaFecha: null, ahora: AHORA })).toBe("EN_PROGRESO");
    expect(estadoInduccion({ progreso: 100, reporte: { ...reporteCompleto, capturaUrl: null, grabacionUrl: null }, proximaFecha: AHORA, ahora: AHORA })).toBe("EN_PROGRESO");
  });
  it("VENCIDA si la próxima fecha pasó y no está completada", () => {
    const pasada = new Date("2026-01-01T00:00:00Z");
    expect(estadoInduccion({ progreso: 50, reporte: null, proximaFecha: pasada, ahora: AHORA })).toBe("VENCIDA");
  });
  it("completada NO se marca vencida aunque la fecha haya pasado", () => {
    const pasada = new Date("2026-01-01T00:00:00Z");
    expect(estadoInduccion({ progreso: 100, reporte: { ...reporteCompleto, proximaFecha: pasada }, proximaFecha: pasada, ahora: AHORA })).toBe("COMPLETADA");
  });
});
