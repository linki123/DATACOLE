import { describe, expect, it } from "vitest";
import { estadoReporteCard, faltantesReporte } from "@/modules/recuperacion/reporte-estado";

const completo = {
  responsableUserId: "u1",
  registroHelpdesk: "HD-1",
  capturaUrl: "https://x/c.png",
  grabacionUrl: null,
  acuerdosCierre: "Acuerdos",
  proximaAccion: "Seguir",
  proximaFecha: new Date("2026-07-01"),
};

describe("estado del reporte (tarjetas)", () => {
  it("sin reporte → PENDIENTE con todos los faltantes", () => {
    const r = estadoReporteCard(null);
    expect(r.estado).toBe("PENDIENTE");
    expect(r.faltantes).toContain("responsable");
    expect(r.faltantes).toContain("captura o grabación");
  });
  it("reporte con evidencia mínima → COMPLETO sin faltantes", () => {
    const r = estadoReporteCard(completo);
    expect(r.estado).toBe("COMPLETO");
    expect(r.faltantes).toEqual([]);
  });
  it("reporte sin acuerdos ni próxima fecha → INCOMPLETO con faltantes precisos", () => {
    const r = estadoReporteCard({ ...completo, acuerdosCierre: null, proximaFecha: null });
    expect(r.estado).toBe("INCOMPLETO");
    expect(r.faltantes).toEqual(["acuerdos de cierre", "próxima fecha"]);
  });
  it("captura O grabación satisface la evidencia visual", () => {
    expect(faltantesReporte({ ...completo, capturaUrl: null, grabacionUrl: "https://x/g.mp4" })).toEqual([]);
    expect(faltantesReporte({ ...completo, capturaUrl: null, grabacionUrl: null })).toContain("captura o grabación");
  });
});
