// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SemaforoBadge } from "@/components/asignaciones/SemaforoBadge";

describe("SemaforoBadge", () => {
  it("muestra Disponible", () => {
    render(<SemaforoBadge nivel="disponible" />);
    expect(screen.getByText("Disponible")).toBeInTheDocument();
  });
  it("muestra Próximo al límite", () => {
    render(<SemaforoBadge nivel="proximo" />);
    expect(screen.getByText("Próximo al límite")).toBeInTheDocument();
  });
  it("muestra Completo", () => {
    render(<SemaforoBadge nivel="completo" />);
    expect(screen.getByText("Completo")).toBeInTheDocument();
  });
});
