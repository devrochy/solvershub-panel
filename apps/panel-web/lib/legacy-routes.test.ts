import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { REDIRECCIONES_A_INGLES } from "./legacy-routes";

/** Todas las rutas reales del panel, en el formato de `redirects()` (`:id`, `:path*`). */
function rutasDe(dir: string, prefijo = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (!e.isDirectory()) return /^(page|route)\.tsx?$/.test(e.name) ? [prefijo || "/"] : [];
    if (e.name.startsWith("_")) return [];
    if (e.name.startsWith("(")) return rutasDe(join(dir, e.name), prefijo);
    const parte = /^\[\[?\.\.\./.test(e.name) ? ":path*" : e.name.replace(/^\[(.*)\]$/, ":$1");
    return rutasDe(join(dir, e.name), `${prefijo}/${parte}`);
  });
}

const patron = (ruta: string) =>
  new RegExp(`^${ruta.split("/").slice(1).map((s) => (s === ":path*" ? "(?:/.*)?" : s.startsWith(":") ? "/[^/]+" : `/${s.replace(/\./g, "\\.")}`)).join("")}$`);

describe("rutas en inglés y redirecciones de las de antes", () => {
  const app = join(__dirname, "..", "app");
  const rutas = new Set(rutasDe(app));

  it("lee el árbol de páginas", () => {
    expect(existsSync(app)).toBe(true);
    expect(rutas.has("/connections/:id/health")).toBe(true);
  });

  it("cada redirección llega a una ruta que existe y no sale de una que existe", () => {
    expect(REDIRECCIONES_A_INGLES.filter((r) => !rutas.has(r.destination))).toEqual([]);
    expect(REDIRECCIONES_A_INGLES.filter((r) => rutas.has(r.source))).toEqual([]);
  });

  it("ninguna redirección vieja captura una ruta nueva (no hay bucles)", () => {
    const viejas = REDIRECCIONES_A_INGLES.map((r) => ({ ...r, re: patron(r.source) }));
    const choques = [...rutas].flatMap((ruta) => viejas.filter((v) => v.re.test(ruta)).map((v) => `${v.source} → ${ruta}`));
    expect(choques).toEqual([]);
  });

  it("una ruta estática vieja no la captura antes una dinámica", () => {
    const destino = (ruta: string) => REDIRECCIONES_A_INGLES.find((r) => patron(r.source).test(ruta))?.destination;
    expect(destino("/agentes/nuevo")).toBe("/agents/new");
    expect(destino("/agentes/a-1")).toBe("/agents/:id");
    expect(destino("/conexiones/instagram/callback")).toBe("/connections/instagram/callback");
    expect(destino("/plataforma/feedback/r-1")).toBe("/platform/feedback/:id");
    expect(destino("/invitacion")).toBe("/invitation");
  });

  it("ninguna ruta usa un segmento en español de los que ya se tradujeron", () => {
    const partes = (r: string) => r.split("/").filter((p) => p && !p.startsWith(":"));
    const nuevas = new Set(REDIRECCIONES_A_INGLES.flatMap((r) => partes(r.destination)));
    const viejas = new Set(REDIRECCIONES_A_INGLES.flatMap((r) => partes(r.source)).filter((p) => !nuevas.has(p)));
    // `/api/pack/*` refleja las rutas de la API del backend, que siguen como están.
    const malas = [...rutas].filter((r) => !r.startsWith("/api/pack/") && partes(r).some((p) => viejas.has(p)));
    expect(malas).toEqual([]);
  });
});
