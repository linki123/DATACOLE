// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FormField } from "@/components/ui/FormField";

describe("FormField", () => {
  it("enlaza la etiqueta con el control y muestra el error", () => {
    render(
      <FormField label="Correo" name="email" error="Correo inválido.">
        <input id="email" name="email" />
      </FormField>,
    );
    expect(screen.getByLabelText("Correo")).toBeInTheDocument();
    expect(screen.getByText("Correo inválido.")).toBeInTheDocument();
  });

  it("sin error no renderiza mensaje", () => {
    render(
      <FormField label="Nombre" name="name">
        <input id="name" name="name" />
      </FormField>,
    );
    expect(screen.queryByText(/inválido/i)).toBeNull();
  });
});
