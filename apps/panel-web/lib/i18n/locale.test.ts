import { describe, expect, it } from "vitest";

import { localeForVisit } from "./locale";

describe("idioma de una visita", () => {
  it("sigue al país desde donde se abre, aunque el navegador diga otra cosa", () => {
    expect(localeForVisit({ pais: "CO", acepta: "en-US" })).toBe("es");
    expect(localeForVisit({ pais: "ES" })).toBe("es");
    expect(localeForVisit({ pais: "US", acepta: "es-CO" })).toBe("en");
    expect(localeForVisit({ pais: "BR" })).toBe("en");
  });

  it("lo que eligió la persona manda sobre el país", () => {
    expect(localeForVisit({ cookie: "a=1; sh_locale=en", pais: "CO" })).toBe("en");
    expect(localeForVisit({ cookie: "sh_locale=es; b=2", pais: "US" })).toBe("es");
    expect(localeForVisit({ cookie: "sh_locale=fr", pais: "CO" })).toBe("es");
    expect(localeForVisit({ cookie: "otra_sh_locale=en", pais: "CO" })).toBe("es");
  });

  it("sin país conocido usa el idioma del navegador, y sin nada, inglés", () => {
    for (const pais of [undefined, "", "XX", "T1"]) {
      expect(localeForVisit({ pais, acepta: "es-419,es;q=0.9" })).toBe("es");
      expect(localeForVisit({ pais, acepta: "en-US,es;q=0.5" })).toBe("en");
      expect(localeForVisit({ pais })).toBe("en");
    }
  });
});
