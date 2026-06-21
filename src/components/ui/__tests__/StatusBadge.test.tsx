// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusBadge } from "@/components/ui/StatusBadge";

describe("StatusBadge", () => {
  it("muestra 'Activo' cuando active=true", () => {
    render(<StatusBadge active />);
    expect(screen.getByText("Activo")).toBeInTheDocument();
  });

  it("muestra 'Inactivo' cuando active=false", () => {
    render(<StatusBadge active={false} />);
    expect(screen.getByText("Inactivo")).toBeInTheDocument();
  });
});
