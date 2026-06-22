import { test, expect } from "@playwright/test";
import { e2eDisponible } from "./guards";
import { login } from "./helpers";

test.describe("Smoke E2E", () => {
  test.skip(!e2eDisponible(), "Entorno E2E no configurado (E2E_DATABASE_URL ausente).");

  test("health endpoint responde 200", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
  });

  test("login y acceso al panel", async ({ page }) => {
    await login(page);
    await expect(page.getByRole("heading", { name: /panel/i })).toBeVisible();
  });
});
