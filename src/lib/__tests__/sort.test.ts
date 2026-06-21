import { describe, expect, it } from "vitest";
import { parseSort } from "@/lib/sort";

const allowed = ["username", "name", "isActive"] as const;

describe("parseSort (lista blanca)", () => {
  it("acepta un campo permitido", () => {
    expect(parseSort(allowed, "name", "desc")).toEqual({ field: "name", dir: "desc" });
  });

  it("usa dirección asc por defecto", () => {
    expect(parseSort(allowed, "name", undefined)).toEqual({ field: "name", dir: "asc" });
  });

  it("rechaza campos no permitidos → undefined (orden por defecto)", () => {
    expect(parseSort(allowed, "passwordHash", "asc")).toBeUndefined();
  });

  it("sin campo → undefined", () => {
    expect(parseSort(allowed, undefined, "asc")).toBeUndefined();
  });

  it("dirección inválida → asc", () => {
    expect(parseSort(allowed, "username", "loquesea")).toEqual({ field: "username", dir: "asc" });
  });
});
