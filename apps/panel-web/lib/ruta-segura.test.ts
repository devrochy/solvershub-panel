import { describe, expect, it } from "vitest";

import { destinoTrasLogin, rutaDeLogin, rutaInternaSegura } from "@/lib/ruta-segura";

describe("rutaInternaSegura", () => {
  it("acepta rutas del panel, con consulta y fragmento", () => {
    expect(rutaInternaSegura("/help")).toBe("/help");
    expect(rutaInternaSegura("/help/guia/pagina?x=1#seccion")).toBe("/help/guia/pagina?x=1#seccion");
    expect(rutaInternaSegura(["/help", "/otra"])).toBe("/help");
  });

  it("rechaza lo que sale del panel o rompe el login", () => {
    for (const malo of [undefined, null, "", "ayuda", "//otro.test", "/\\otro.test", "https://otro.test", "javascript:alert(1)", "/a\nb", "/login", "/login?volver=/x", "/api/session/close"]) {
      expect(rutaInternaSegura(malo as string | null | undefined)).toBeNull();
    }
  });

  it("destinoTrasLogin cae en el Resumen", () => {
    expect(destinoTrasLogin("//otro.test")).toBe("/dashboard");
    expect(destinoTrasLogin("/help/x")).toBe("/help/x");
  });

  it("rutaDeLogin codifica la ruta", () => {
    expect(rutaDeLogin("/help/a b?x=1")).toBe("/login?volver=%2Fhelp%2Fa%20b%3Fx%3D1");
    expect(rutaDeLogin("//otro.test")).toBe("/login");
  });
});
