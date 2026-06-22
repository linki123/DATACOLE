import { describe, expect, it } from "vitest";
import { semaforoConfigSchema } from "@/modules/configuracion/schemas/semaforo-config-schema";
import { createEstadoColegioSchema } from "@/modules/configuracion/schemas/estado-colegio-schema";

describe("semaforoConfigSchema", () => {
  it("acepta umbral entero entre 1 y 99", () => {
    expect(semaforoConfigSchema.parse({ umbralProximoPorcentaje: 90 }).umbralProximoPorcentaje).toBe(90);
    expect(semaforoConfigSchema.parse({ umbralProximoPorcentaje: "1" }).umbralProximoPorcentaje).toBe(1);
  });
  it("rechaza 0, 100 y valores fuera de rango", () => {
    expect(semaforoConfigSchema.safeParse({ umbralProximoPorcentaje: 0 }).success).toBe(false);
    expect(semaforoConfigSchema.safeParse({ umbralProximoPorcentaje: 100 }).success).toBe(false);
    expect(semaforoConfigSchema.safeParse({ umbralProximoPorcentaje: 150 }).success).toBe(false);
    expect(semaforoConfigSchema.safeParse({ umbralProximoPorcentaje: 5.5 }).success).toBe(false);
  });
});

describe("createEstadoColegioSchema", () => {
  it("exige code estable en MAYÚSCULAS", () => {
    expect(createEstadoColegioSchema.safeParse({ code: "EN_RIESGO", nombre: "En riesgo", descripcion: "", orden: 1 }).success).toBe(true);
    expect(createEstadoColegioSchema.safeParse({ code: "en-riesgo", nombre: "x", descripcion: "", orden: 1 }).success).toBe(false);
    expect(createEstadoColegioSchema.safeParse({ code: "1MAL", nombre: "x", descripcion: "", orden: 1 }).success).toBe(false);
  });
  it("normaliza descripción vacía a null", () => {
    const r = createEstadoColegioSchema.parse({ code: "OK_X", nombre: "Ok", descripcion: "", orden: 0 });
    expect(r.descripcion).toBeNull();
  });
});
