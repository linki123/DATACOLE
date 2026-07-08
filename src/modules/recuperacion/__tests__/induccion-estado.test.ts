import { describe, expect, it } from "vitest";
import { estadoInduccion, reporteMinimoValido, type ReporteMinimoCampos } from "@/modules/recuperacion/induccion-estado";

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

describe("estadoInduccion (derivado de criterios)", () => {
  it("PENDIENTE con 0 criterios completados", () => {
    expect(estadoInduccion({ completados: 0, total: 5 })).toBe("PENDIENTE");
  });
  it("PENDIENTE si la inducción no tiene criterios", () => {
    expect(estadoInduccion({ completados: 0, total: 0 })).toBe("PENDIENTE");
  });
  it("EN_PROGRESO con algunos criterios completados (no todos)", () => {
    expect(estadoInduccion({ completados: 2, total: 5 })).toBe("EN_PROGRESO");
    expect(estadoInduccion({ completados: 4, total: 5 })).toBe("EN_PROGRESO");
  });
  it("COMPLETADA solo cuando TODOS los criterios están completados", () => {
    expect(estadoInduccion({ completados: 5, total: 5 })).toBe("COMPLETADA");
    expect(estadoInduccion({ completados: 1, total: 1 })).toBe("COMPLETADA");
  });
  it("no depende del reporte ni de fechas (solo del conteo de criterios)", () => {
    expect(estadoInduccion({ completados: 3, total: 3 })).toBe("COMPLETADA");
    expect(estadoInduccion({ completados: 0, total: 3 })).toBe("PENDIENTE");
  });
});
