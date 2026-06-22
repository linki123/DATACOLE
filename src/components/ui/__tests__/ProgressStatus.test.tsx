// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProgressStatus } from "@/components/ui/ProgressStatus";

describe("ProgressStatus (accesible, no depende solo del color)", () => {
  it("muestra estado textual + porcentaje + progressbar con aria", () => {
    render(<ProgressStatus progreso={60} />);
    expect(screen.getByText("En progreso")).toBeTruthy();
    expect(screen.getByText("60%")).toBeTruthy();
    const bar = screen.getByRole("progressbar");
    expect(bar.getAttribute("aria-valuenow")).toBe("60");
    expect(bar.getAttribute("aria-label")).toContain("En progreso");
  });

  it("avance bajo (1–49%) se etiqueta como tal", () => {
    render(<ProgressStatus progreso={30} />);
    expect(screen.getByText("Avance bajo")).toBeTruthy();
  });

  it("vencida prevalece sobre el porcentaje", () => {
    render(<ProgressStatus progreso={80} vencida />);
    expect(screen.getByText("Vencida")).toBeTruthy();
  });

  it("variante compacta conserva texto y porcentaje", () => {
    render(<ProgressStatus progreso={100} variant="compact" />);
    expect(screen.getByText("Completada")).toBeTruthy();
    expect(screen.getByText("100%")).toBeTruthy();
  });

  it("sin instancia (null) → No agregada, sin porcentaje", () => {
    render(<ProgressStatus progreso={null} variant="compact" />);
    expect(screen.getByText("No agregada")).toBeTruthy();
  });
});
