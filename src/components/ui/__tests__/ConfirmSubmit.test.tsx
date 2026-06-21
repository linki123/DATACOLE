// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import type { ActionResult } from "@/types";

describe("ConfirmSubmit", () => {
  it("pide confirmación en dos pasos y permite cancelar sin ejecutar", async () => {
    const action = vi.fn(async (): Promise<ActionResult> => ({ ok: true, data: undefined }));
    const user = userEvent.setup();

    render(
      <ConfirmSubmit
        action={action}
        label="Desactivar"
        variant="danger"
        confirm={{ question: "¿Desactivar?", confirmLabel: "Sí, desactivar" }}
      />,
    );

    // Paso 1: solo el disparador, sin confirmación visible.
    expect(screen.getByRole("button", { name: "Desactivar" })).toBeInTheDocument();
    expect(screen.queryByText("¿Desactivar?")).toBeNull();

    // Paso 2: aparece la confirmación.
    await user.click(screen.getByRole("button", { name: "Desactivar" }));
    expect(screen.getByText("¿Desactivar?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sí, desactivar" })).toBeInTheDocument();

    // Cancelar vuelve al paso 1 y no ejecuta la acción.
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByText("¿Desactivar?")).toBeNull();
    expect(action).not.toHaveBeenCalled();
  });
});
