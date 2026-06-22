import { test, expect } from "@playwright/test";
import { e2eDisponible } from "./guards";
import { login } from "./helpers";

/**
 * Flujos nuevos (post-cierre): importación masiva de colegios y administración de
 * roles/permisos. Requieren un usuario administrador de pruebas (jefatura) con los
 * permisos `colegios.importar` y `permisos.gestionar`. Se omiten si el entorno E2E
 * no está configurado. NUNCA usar credenciales reales.
 */
test.describe("Importación y roles (E2E)", () => {
  test.skip(!e2eDisponible(), "Entorno E2E no configurado (E2E_DATABASE_URL ausente).");

  test("la página de importación de colegios carga", async ({ page }) => {
    await login(page);
    await page.goto("/colegios/importar");
    await expect(page.getByRole("heading", { level: 1 }).filter({ hasText: /importaci/i }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /previsualizar/i })).toBeVisible();
  });

  test("la plantilla de importación se descarga (XLSX)", async ({ page }) => {
    await login(page);
    const res = await page.request.get("/colegios/importar/plantilla");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("spreadsheetml");
  });

  test("la plantilla CSV se descarga", async ({ page }) => {
    await login(page);
    const res = await page.request.get("/colegios/importar/plantilla?formato=csv");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/csv");
  });

  test("administración de roles y permisos carga y lista roles", async ({ page }) => {
    await login(page);
    await page.goto("/configuracion/roles");
    await expect(page.getByRole("heading", { level: 1 }).filter({ hasText: /roles/i }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /guardar permisos/i })).toBeVisible();
  });

  test("las pestañas de configuración navegan", async ({ page }) => {
    await login(page);
    await page.goto("/configuracion/diagnostico");
    await page.getByRole("link", { name: /^Tickets$/ }).first().click();
    await expect(page).toHaveURL(/\/configuracion\/tickets/);
  });
});
