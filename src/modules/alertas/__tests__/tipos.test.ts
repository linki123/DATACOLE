import { describe, expect, it } from "vitest";
import { construirDedupeKey, enlaceDeAlerta } from "@/modules/alertas/tipos";

describe("construirDedupeKey", () => {
  const f1 = new Date("2026-07-01T00:00:00.000Z");
  const f2 = new Date("2026-07-02T00:00:00.000Z");
  it("es determinista para los mismos datos", () => {
    expect(construirDedupeKey("PLAN_ATRASADO", "t1", f1)).toBe(construirDedupeKey("PLAN_ATRASADO", "t1", f1));
  });
  it("cambia si cambia la fecha relevante (nueva condición)", () => {
    expect(construirDedupeKey("PLAN_ATRASADO", "t1", f1)).not.toBe(construirDedupeKey("PLAN_ATRASADO", "t1", f2));
  });
  it("usa NA cuando no hay fecha", () => {
    expect(construirDedupeKey("ACUERDO_VENCIDO", "t1", null)).toBe("ACUERDO_VENCIDO:t1:NA");
  });
});

describe("enlaceDeAlerta (mapa cerrado)", () => {
  it("deriva rutas por tipo de entidad", () => {
    expect(enlaceDeAlerta({ entidadTipo: "REUNION", entidadId: "r1", colegioId: "c1", metadata: null })).toBe("/reuniones/r1");
    expect(enlaceDeAlerta({ entidadTipo: "PLAN", entidadId: "p1", colegioId: "c1", metadata: null })).toBe("/recuperacion/p1");
    expect(enlaceDeAlerta({ entidadTipo: "COLEGIO", entidadId: "c1", colegioId: "c1", metadata: null })).toBe("/colegios/c1");
  });
  it("acuerdo usa la reunión del metadata (o cae al colegio)", () => {
    expect(enlaceDeAlerta({ entidadTipo: "ACUERDO", entidadId: "a1", colegioId: "c1", metadata: { reunionId: "r9" } })).toBe("/reuniones/r9");
    expect(enlaceDeAlerta({ entidadTipo: "ACUERDO", entidadId: "a1", colegioId: "c1", metadata: null })).toBe("/colegios/c1");
  });
});
