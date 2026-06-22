import { describe, expect, it } from "vitest";
import { celdaSegura, neutralizarFormula, nombreArchivoSeguro } from "@/modules/reportes/generadores/sanitize";

describe("neutralizarFormula", () => {
  it("antepone apóstrofo a cadenas que empiezan por = + - @", () => {
    expect(neutralizarFormula("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(neutralizarFormula("+1+1")).toBe("'+1+1");
    expect(neutralizarFormula("-2")).toBe("'-2");
    expect(neutralizarFormula("@cmd")).toBe("'@cmd");
  });
  it("considera espacios iniciales antes del carácter peligroso", () => {
    expect(neutralizarFormula("   =1+1")).toBe("'   =1+1");
    expect(neutralizarFormula("  @x")).toBe("'  @x");
  });
  it("neutraliza tab y retorno de carro iniciales", () => {
    expect(neutralizarFormula("\t=1")).toBe("'\t=1");
    expect(neutralizarFormula("\r=1")).toBe("'\r=1");
  });
  it("no altera texto seguro", () => {
    expect(neutralizarFormula("Colegio San José")).toBe("Colegio San José");
    expect(neutralizarFormula("123")).toBe("123");
    expect(neutralizarFormula("")).toBe("");
  });
});

describe("celdaSegura", () => {
  it("solo neutraliza cadenas; números y null intactos", () => {
    expect(celdaSegura(42)).toBe(42);
    expect(celdaSegura(null)).toBeNull();
    expect(celdaSegura("=1")).toBe("'=1");
  });
});

describe("nombreArchivoSeguro", () => {
  it("acota a caracteres seguros y fija la extensión", () => {
    expect(nombreArchivoSeguro("reporte colegios", "pdf")).toBe("reporte_colegios.pdf");
    expect(nombreArchivoSeguro("a/b\\c", "xlsx")).toBe("a_b_c.xlsx");
  });
  it("elimina saltos de línea (sin inyección de encabezados)", () => {
    const n = nombreArchivoSeguro("x\r\nContent-Disposition: y", "pdf");
    expect(n).not.toContain("\n");
    expect(n).not.toContain("\r");
    expect(n.endsWith(".pdf")).toBe(true);
  });
  it("nunca queda vacío", () => {
    expect(nombreArchivoSeguro("///", "pdf")).toBe("reporte.pdf");
  });
});
