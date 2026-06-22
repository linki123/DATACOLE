import { describe, expect, it } from "vitest";
import { construirDedupeKey, enlaceDeAlerta } from "@/modules/alertas/tipos";

describe("construirDedupeKey", () => {
  const f1 = new Date("2026-07-01T00:00:00.000Z");
  const f2 = new Date("2026-07-02T00:00:00.000Z");
  it("es determinista para los mismos datos", () => {
    expect(construirDedupeKey("TICKET_RESOLUCION_VENCIDA", "t1", f1)).toBe(construirDedupeKey("TICKET_RESOLUCION_VENCIDA", "t1", f1));
  });
  it("cambia si cambia la fecha relevante (nueva condición)", () => {
    expect(construirDedupeKey("TICKET_RESOLUCION_VENCIDA", "t1", f1)).not.toBe(construirDedupeKey("TICKET_RESOLUCION_VENCIDA", "t1", f2));
  });
  it("usa NA cuando no hay fecha", () => {
    expect(construirDedupeKey("TICKET_SIN_RESPONSABLE", "t1", null)).toBe("TICKET_SIN_RESPONSABLE:t1:NA");
  });
});

describe("enlaceDeAlerta (mapa cerrado)", () => {
  it("deriva rutas por tipo de entidad", () => {
    expect(enlaceDeAlerta({ entidadTipo: "TICKET", entidadId: "t1", colegioId: "c1", metadata: null })).toBe("/tickets/t1");
    expect(enlaceDeAlerta({ entidadTipo: "REUNION", entidadId: "r1", colegioId: "c1", metadata: null })).toBe("/reuniones/r1");
    expect(enlaceDeAlerta({ entidadTipo: "PLAN", entidadId: "p1", colegioId: "c1", metadata: null })).toBe("/recuperacion/p1");
    expect(enlaceDeAlerta({ entidadTipo: "COLEGIO", entidadId: "c1", colegioId: "c1", metadata: null })).toBe("/colegios/c1");
  });
  it("acuerdo usa la reunión del metadata (o cae al colegio)", () => {
    expect(enlaceDeAlerta({ entidadTipo: "ACUERDO", entidadId: "a1", colegioId: "c1", metadata: { reunionId: "r9" } })).toBe("/reuniones/r9");
    expect(enlaceDeAlerta({ entidadTipo: "ACUERDO", entidadId: "a1", colegioId: "c1", metadata: null })).toBe("/colegios/c1");
  });
  it("tarea usa el plan del metadata (o cae al colegio)", () => {
    expect(enlaceDeAlerta({ entidadTipo: "TAREA", entidadId: "ta1", colegioId: "c1", metadata: { planId: "p9" } })).toBe("/recuperacion/p9");
    expect(enlaceDeAlerta({ entidadTipo: "TAREA", entidadId: "ta1", colegioId: null, metadata: null })).toBeNull();
  });
});
