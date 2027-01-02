import { expect, test } from "@playwright/test";

import { CLAVE, NEGOCIO, USUARIO } from "./api-falsa.mjs";

// A-02 del ciclo de pruebas 2027-01-01: el enlace de la fila cubría el «⋯» y el clic abría la ficha. Solo se ve con un
// clic de mouse en un navegador real: por teclado, o en jsdom, el menú siempre abrió.
test("en Negocios, el clic en «⋯» abre el menú y el resto de la fila abre la ficha", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email or username").fill(USUARIO);
  await page.locator("#password").fill(CLAVE);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  await page.goto("/tenants");
  await page.getByRole("button", { name: `More actions for ${NEGOCIO.name}` }).click();
  await expect(page.getByRole("menuitem", { name: "Delete business" })).toBeVisible();
  await expect(page).toHaveURL(/\/tenants$/);

  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: `Open ${NEGOCIO.name}` }).click();
  await expect(page).toHaveURL(new RegExp(`negocio=${NEGOCIO.id}`));
});
