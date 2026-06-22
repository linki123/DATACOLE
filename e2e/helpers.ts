import type { Page } from "@playwright/test";

export const ADMIN_USER = process.env.E2E_ADMIN_USERNAME ?? "admin";
export const ADMIN_PASS = process.env.E2E_ADMIN_PASSWORD ?? "";

/** Inicia sesión usando las credenciales E2E y espera el panel. */
export async function login(page: Page, user = ADMIN_USER, pass = ADMIN_PASS): Promise<void> {
  await page.goto("/login");
  await page.locator('input[name="username"]').fill(user);
  await page.locator('input[name="password"]').fill(pass);
  await page.getByRole("button", { name: /ingresar|entrar|iniciar sesión/i }).click();
  await page.waitForURL(/\/dashboard/);
}
