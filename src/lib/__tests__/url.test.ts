import { describe, expect, it } from "vitest";
import { buildListUrl } from "@/lib/url";

describe("buildListUrl", () => {
  it("omite valores vacíos y la página 1", () => {
    expect(buildListUrl("/usuarios", { search: "ana", page: 1, roleId: "" })).toBe("/usuarios?search=ana");
  });

  it("incluye página > 1 y parámetros de orden", () => {
    expect(buildListUrl("/colegios", { search: "x", page: 3, sort: "nombre", dir: "desc" })).toBe(
      "/colegios?search=x&page=3&sort=nombre&dir=desc",
    );
  });

  it("sin parámetros devuelve solo el pathname", () => {
    expect(buildListUrl("/asesores", {})).toBe("/asesores");
  });
});
