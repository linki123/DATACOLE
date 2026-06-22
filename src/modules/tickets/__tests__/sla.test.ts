import { describe, expect, it } from "vitest";
import { calcularObjetivoSla, peorEstado, resolverPolitica, type PoliticaAplicable } from "@/modules/tickets/sla";

const base = new Date("2026-07-01T00:00:00.000Z");

describe("calcularObjetivoSla", () => {
  it("EN_PLAZO cuando falta tiempo y no está por vencer", () => {
    const r = calcularObjetivoSla({ fechaBase: base, objetivoHoras: 24, proximoAVencerHoras: 4, fechaCumplida: null, ahora: new Date("2026-07-01T05:00:00.000Z"), cancelado: false });
    expect(r.estado).toBe("EN_PLAZO");
  });
  it("PROXIMO_A_VENCER dentro de la ventana", () => {
    const r = calcularObjetivoSla({ fechaBase: base, objetivoHoras: 24, proximoAVencerHoras: 4, fechaCumplida: null, ahora: new Date("2026-07-01T21:00:00.000Z"), cancelado: false });
    expect(r.estado).toBe("PROXIMO_A_VENCER");
  });
  it("VENCIDO pasado el límite", () => {
    const r = calcularObjetivoSla({ fechaBase: base, objetivoHoras: 24, proximoAVencerHoras: 4, fechaCumplida: null, ahora: new Date("2026-07-02T01:00:00.000Z"), cancelado: false });
    expect(r.estado).toBe("VENCIDO");
  });
  it("CUMPLIDO si se resolvió dentro del plazo", () => {
    const r = calcularObjetivoSla({ fechaBase: base, objetivoHoras: 24, proximoAVencerHoras: 4, fechaCumplida: new Date("2026-07-01T10:00:00.000Z"), ahora: new Date("2026-07-03T00:00:00.000Z"), cancelado: false });
    expect(r.estado).toBe("CUMPLIDO");
  });
  it("INCUMPLIDO si se resolvió tarde", () => {
    const r = calcularObjetivoSla({ fechaBase: base, objetivoHoras: 24, proximoAVencerHoras: 4, fechaCumplida: new Date("2026-07-02T05:00:00.000Z"), ahora: new Date("2026-07-03T00:00:00.000Z"), cancelado: false });
    expect(r.estado).toBe("INCUMPLIDO");
  });
  it("NO_APLICA si está cancelado o el objetivo es nulo", () => {
    expect(calcularObjetivoSla({ fechaBase: base, objetivoHoras: 24, proximoAVencerHoras: 4, fechaCumplida: null, ahora: base, cancelado: true }).estado).toBe("NO_APLICA");
    expect(calcularObjetivoSla({ fechaBase: base, objetivoHoras: null, proximoAVencerHoras: 4, fechaCumplida: null, ahora: base, cancelado: false }).estado).toBe("NO_APLICA");
  });
});

describe("peorEstado", () => {
  it("elige el más severo", () => {
    expect(peorEstado("EN_PLAZO", "VENCIDO")).toBe("VENCIDO");
    expect(peorEstado("CUMPLIDO", "NO_APLICA")).toBe("CUMPLIDO");
    expect(peorEstado("PROXIMO_A_VENCER", "INCUMPLIDO")).toBe("INCUMPLIDO");
  });
});

describe("resolverPolitica (determinista)", () => {
  const cat = "cat1";
  const pri = "pri1";
  const policies: PoliticaAplicable[] = [
    { id: "exacta", code: "E", nombre: "Exacta", categoriaId: cat, prioridadId: pri, resolucionHoras: 8, primeraRespuestaHoras: null, proximoAVencerHoras: 2 },
    { id: "soloPri", code: "P", nombre: "Prioridad", categoriaId: null, prioridadId: pri, resolucionHoras: 12, primeraRespuestaHoras: null, proximoAVencerHoras: 2 },
    { id: "soloCat", code: "C", nombre: "Categoría", categoriaId: cat, prioridadId: null, resolucionHoras: 16, primeraRespuestaHoras: null, proximoAVencerHoras: 2 },
    { id: "general", code: "G", nombre: "General", categoriaId: null, prioridadId: null, resolucionHoras: 24, primeraRespuestaHoras: null, proximoAVencerHoras: 4 },
  ];

  it("prefiere la coincidencia exacta", () => {
    const r = resolverPolitica(policies, { categoriaId: cat, prioridadId: pri });
    expect(r.ok && r.policy.id).toBe("exacta");
  });
  it("cae a solo prioridad", () => {
    const r = resolverPolitica(policies, { categoriaId: "otra", prioridadId: pri });
    expect(r.ok && r.policy.id).toBe("soloPri");
  });
  it("cae a solo categoría", () => {
    const r = resolverPolitica(policies, { categoriaId: cat, prioridadId: "otra" });
    expect(r.ok && r.policy.id).toBe("soloCat");
  });
  it("cae a la general", () => {
    const r = resolverPolitica(policies, { categoriaId: "x", prioridadId: "y" });
    expect(r.ok && r.policy.id).toBe("general");
  });
  it("detecta ambigüedad en el mismo nivel", () => {
    const dup: PoliticaAplicable[] = [policies[3], { ...policies[3], id: "general2", code: "G2" }];
    const r = resolverPolitica(dup, { categoriaId: "x", prioridadId: "y" });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.motivo).toBe("AMBIGUA");
  });
  it("devuelve NINGUNA si no hay aplicables", () => {
    const r = resolverPolitica([], { categoriaId: "x", prioridadId: "y" });
    expect(!r.ok && r.motivo).toBe("NINGUNA");
  });
});
