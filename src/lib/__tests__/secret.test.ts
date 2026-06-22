import { describe, expect, it } from "vitest";
import { compararSecreto } from "@/lib/secret";

describe("compararSecreto", () => {
  it("acepta secretos iguales", () => {
    expect(compararSecreto("super-secreto", "super-secreto")).toBe(true);
  });
  it("rechaza secreto ausente o esperado ausente", () => {
    expect(compararSecreto(null, "x")).toBe(false);
    expect(compararSecreto("x", undefined)).toBe(false);
    expect(compararSecreto("", "x")).toBe(false);
  });
  it("rechaza longitudes distintas (antes de timingSafeEqual)", () => {
    expect(compararSecreto("corto", "mucho-mas-largo")).toBe(false);
  });
  it("rechaza secretos de igual longitud pero distintos", () => {
    expect(compararSecreto("aaaaa", "bbbbb")).toBe(false);
  });
});
