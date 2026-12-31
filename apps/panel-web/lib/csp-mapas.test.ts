import { describe, expect, it } from "vitest";

import nextConfig from "../next.config";

const MOSAICOS = "https://*.tile.openstreetmap.org";

/** CSP que Next aplicaría a `ruta`: la última regla que coincide gana (igual que en `next.config.ts`). */
async function cspDe(ruta: string): Promise<string | undefined> {
  const reglas = (await nextConfig.headers?.()) ?? [];
  let csp: string | undefined;
  for (const regla of reglas) {
    const patron = new RegExp(
      `^${regla.source.replace(/:[a-z]+\*/gi, ".*").replace(/:[a-z]+/gi, "[^/]+")}$`,
      "i",
    );
    if (!patron.test(ruta)) continue;
    const valor = regla.headers.find((h) => h.key === "Content-Security-Policy")?.value;
    if (valor) csp = valor;
  }
  return csp;
}

const imgSrc = (csp: string | undefined) => csp?.split(";").map((p) => p.trim()).find((p) => p.startsWith("img-src"));

describe("CSP de las páginas con mapa", () => {
  it.each([
    "/collections/portfolios/eadfce97-1e66-4425-ae97-0d65c9deda5a/route",
    "/collections/in-field",
    "/real-estate/listings-intake/123",
    "/real-estate/inventory/123",
  ])("%s deja cargar los mosaicos de OpenStreetMap", async (ruta) => {
    expect(imgSrc(await cspDe(ruta))).toBe(`img-src 'self' data: blob: ${MOSAICOS}`);
  });

  it.each(["/collections/portfolios/abc", "/collections/portfolios/abc/cash", "/collections/collectors", "/agenda"])(
    "%s sigue solo con imágenes propias",
    async (ruta) => {
      expect(imgSrc(await cspDe(ruta))).toBe("img-src 'self' data: blob:");
    },
  );

  it("solo cambia img-src: scripts y conexiones siguen en 'self'", async () => {
    const csp = await cspDe("/collections/portfolios/abc/route");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).toContain("default-src 'self'");
    expect(csp).not.toContain("https:;");
  });
});
