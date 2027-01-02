import { expect, test, type Page } from "@playwright/test";

import { CLAVE, USUARIO } from "./api-falsa.mjs";

type ResultadoAxe = {
  violations: { id: string; impact: string | null; help: string; nodes: { target: string[] }[] }[];
};

async function entrar(page: Page, usuario: string, clave: string) {
  await page.goto("/login");
  await page.getByLabel("Email or username").fill(usuario);
  await page.locator("#password").fill(clave);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("sin sesión, la wiki manda al login y recuerda a dónde volver", async ({ page }) => {
  await page.goto("/help");
  await expect(page).toHaveURL(/\/login\?volver=%2Fhelp/);
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

test("el login no tiene problemas graves de accesibilidad", async ({ page }) => {
  await page.goto("/login");
  // La portada entra con animaciones de opacidad (`sh-acceso-sube`, hasta ~1,9 s con sus retrasos). Si axe mide a
  // mitad de camino, el texto aún semitransparente da `color-contrast` (falló así en 4 runs entre el 11 y el 18 de
  // dic., en los dos intentos de Playwright). Se mide el estado final, el que ve la persona.
  // Solo las finitas: una infinita (un spinner) nunca termina y colgaría el test. `allSettled`: una cancelada rechaza.
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished),
    ),
  );
  await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  const resultado = await page.evaluate(
    () => (window as unknown as { axe: { run: () => Promise<ResultadoAxe> } }).axe.run(),
  );
  const graves = resultado.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(graves.map((v) => `${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
});

test("con credenciales erróneas muestra el motivo y no entra", async ({ page, context }) => {
  await entrar(page, USUARIO, "clave-equivocada");
  await expect(page.getByText("Incorrect email or password.")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
  expect((await context.cookies()).some((c) => c.name === "panel_session")).toBe(false);
});

test("con credenciales válidas entra al resumen con la sesión protegida", async ({ page, context }) => {
  await entrar(page, USUARIO, CLAVE);
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  const sesion = (await context.cookies()).find((c) => c.name === "panel_session");
  expect(sesion?.httpOnly).toBe(true);
});

test("el BFF rechaza una petición que cambia estado desde otro origen", async ({ request }) => {
  const res = await request.post("/api/session", {
    headers: { Origin: "https://sitio-ajeno.example" },
    data: { identifier: USUARIO, password: CLAVE },
  });
  expect(res.status()).toBe(403);
});

test("en español, el login y el panel cambian de idioma y lo recuerdan", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Español" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await page.getByLabel("Correo o usuario").fill(USUARIO);
  await page.locator("#password").fill(CLAVE);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
});

test("una dirección en español de antes lleva a la nueva", async ({ page }) => {
  await entrar(page, USUARIO, CLAVE);
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/conversaciones?estado=abiertas");
  await expect(page).toHaveURL(/\/conversations\?estado=abiertas/);
});

test("abre en español desde Colombia, y lo que elige la persona manda sobre el país", async ({ page }) => {
  await page.setExtraHTTPHeaders({ "CF-IPCountry": "CO" });
  await page.goto("/login");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});
