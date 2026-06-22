import { test, expect } from "@playwright/test";
import { e2eDisponible } from "./guards";
import { login } from "./helpers";

/**
 * Flujos críticos. Usa datos identificables como prueba (prefijo "E2E ").
 * NOTA: depende del esquema y de la UI; en la primera ejecución pueden requerir
 * ajustar selectores. La limpieza la realiza el harness E2E sobre la base dedicada
 * (`sistema_colegios_e2e`); estas pruebas NUNCA limpian otras bases.
 */
test.describe("Flujos críticos E2E", () => {
  test.skip(!e2eDisponible(), "Entorno E2E no configurado (E2E_DATABASE_URL ausente).");

  test("navegación principal por las secciones", async ({ page }) => {
    await login(page);
    for (const [href, patron] of [
      ["/colegios", /colegios/i],
      ["/asesores", /asesores/i],
      ["/tickets", /tickets/i],
      ["/dashboard", /panel|indicadores/i],
      ["/reportes", /reportes/i],
    ] as const) {
      await page.goto(href);
      await expect(page.getByRole("heading", { level: 1 }).filter({ hasText: patron }).first()).toBeVisible();
    }
  });

  test("dashboard muestra indicadores", async ({ page }) => {
    await login(page);
    await page.goto("/dashboard");
    await expect(page.getByText(/indicadores/i).first()).toBeVisible();
  });

  test("exportación de reporte (PDF) responde con contenido", async ({ page }) => {
    await login(page);
    // Reutiliza la sesión (cookies) para descargar vía el Route Handler protegido.
    const res = await page.request.get("/api/reportes/colegios?format=pdf");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/pdf");
  });

  test("exportación de reporte (Excel) responde con contenido", async ({ page }) => {
    await login(page);
    const res = await page.request.get("/api/reportes/ejecutivo?format=xlsx");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("spreadsheetml");
  });

  test("crea un colegio de prueba (scaffold)", async ({ page }) => {
    await login(page);
    await page.goto("/colegios");
    const nuevo = page.getByRole("link", { name: /nuevo colegio|crear colegio|nuevo/i }).first();
    await nuevo.click();
    const nombre = `E2E Colegio ${Date.now()}`;
    await page.locator('input[name="nombre"]').fill(nombre);
    await page.getByRole("button", { name: /crear|guardar/i }).first().click();
    await expect(page.getByText(nombre).first()).toBeVisible();
  });
});
