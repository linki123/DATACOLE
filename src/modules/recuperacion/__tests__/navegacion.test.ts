import { describe, expect, it } from "vitest";
import { enlaceInduccion, rutaInducciones, seleccionarInduccion } from "@/modules/recuperacion/navegacion";

describe("navegación de la Ruta de Inducciones", () => {
  const planId = "plan_123";
  const induccionId = "plan_induccion_456";

  it("«Abrir ruta completa» usa el planId como segmento de ruta (nivel PLAN)", () => {
    expect(rutaInducciones(planId)).toBe("/recuperacion/plan_123");
  });

  it("el enlace de una inducción pone el PLAN en la ruta y la inducción en el query (no al revés)", () => {
    expect(enlaceInduccion(planId, induccionId)).toBe("/recuperacion/plan_123?induccion=plan_induccion_456");
  });

  it("el enlace NUNCA usa el planInduccionId como segmento de ruta (evita el 404)", () => {
    const href = enlaceInduccion(planId, induccionId);
    // El segmento de ruta es el plan; la inducción solo aparece tras `?induccion=`.
    expect(href.startsWith(`/recuperacion/${planId}?`)).toBe(true);
    expect(href).not.toBe(`/recuperacion/${induccionId}`);
    expect(href.split("?")[0]).toBe(`/recuperacion/${planId}`);
  });

  describe("seleccionarInduccion (validación del query `induccion`)", () => {
    const inducciones = [
      { id: "a", nombre: "Web y Data" },
      { id: "b", nombre: "Pensiones" },
    ];

    it("abre la inducción indicada cuando pertenece al plan", () => {
      expect(seleccionarInduccion(inducciones, "b")?.id).toBe("b");
    });

    it("ignora el parámetro (abre la primera) si la inducción es de OTRO plan", () => {
      expect(seleccionarInduccion(inducciones, "de_otro_plan")?.id).toBe("a");
    });

    it("abre la primera inducción si el parámetro está vacío o ausente", () => {
      expect(seleccionarInduccion(inducciones, "")?.id).toBe("a");
      expect(seleccionarInduccion(inducciones, null)?.id).toBe("a");
      expect(seleccionarInduccion(inducciones, undefined)?.id).toBe("a");
    });

    it("devuelve null (sin lanzar) si el plan no tiene inducciones", () => {
      expect(seleccionarInduccion([], "cualquiera")).toBeNull();
    });
  });
});
