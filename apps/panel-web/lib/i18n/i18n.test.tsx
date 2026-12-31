import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";

import { localeForVisit, localized, localizedList, localeTag, t, tr, type Locale } from ".";

const estado = (globalThis as unknown as { __shI18n: { fijo?: Locale; es: Record<string, string>; importando: boolean } }).__shI18n;
const catalogo = estado.es;
const con = (idioma: Locale, es: Record<string, string> = {}) => Object.assign(estado, { fijo: idioma, es });

afterEach(() => Object.assign(estado, { fijo: "es", es: catalogo, importando: false }));

describe("t", () => {
  it("en inglés devuelve la llave sin el contexto", () => {
    con("en", { "Active||agent": "Activo" });
    expect(t("Active||agent")).toBe("Active");
    expect(t("{count} products", { count: 3 })).toBe("3 products");
  });
  it("en español usa el catálogo y, si falta, el inglés", () => {
    con("es", { "{count} products": "{count} productos" });
    expect(t("{count} products", { count: 0 })).toBe("0 productos");
    expect(t("Missing")).toBe("Missing");
  });
  it("un valor vacío no pinta nada y uno con llaves no se vuelve a interpretar", () => {
    con("en");
    expect(t("a{x}{y}b", { x: null, y: false })).toBe("ab");
    expect(t("{x} {y}", { x: "{y}", y: "1" })).toBe("{y} 1");
  });
  it("falla si se resuelve al importar", () => {
    estado.importando = true;
    expect(() => t("Save")).toThrow(/localized/);
  });
});

describe("tr", () => {
  it("cambia el orden de los elementos según el idioma y escapa los valores", () => {
    const texto = () =>
      renderToStaticMarkup(<p>{tr("<0>{name}</0> owns it", { name: "<i>" }, [(c) => <b>{c}</b>])}</p>);
    con("en");
    expect(texto()).toBe("<p><b>&lt;i&gt;</b> owns it</p>");
    con("es", { "<0>{name}</0> owns it": "Es de <0>{name}</0>" });
    expect(texto()).toBe("<p>Es de <b>&lt;i&gt;</b></p>");
  });
});

describe("localized", () => {
  it("se lee en el idioma del momento, con identidad estable", () => {
    const X = localized(() => ({ a: { label: t("Yes") } }));
    con("es", { Yes: "Sí" });
    expect({ ...X }).toEqual({ a: { label: "Sí" } });
    expect(X.a).toBe(X.a);
    con("en");
    expect(Object.entries(X)).toEqual([["a", { label: "Yes" }]]);
  });
  it("las listas siguen siendo listas", () => {
    con("es", { Yes: "Sí" });
    const L = localizedList(() => [t("Yes"), "b"] as const);
    expect(Array.isArray(L)).toBe(true);
    expect([...L]).toEqual(["Sí", "b"]);
    expect(L.map((x) => x).length).toBe(2);
    expect(JSON.stringify(L)).toBe('["Sí","b"]');
    expect(Object.keys(L)).toEqual(["0", "1"]);
  });
  it("sirve para Intl, Map y objetos congelados", () => {
    const N = localized(() => new Intl.NumberFormat(localeTag()));
    const M = localized(() => new Map([["a", 1]]));
    con("en");
    expect(N.format(1234.5)).toBe("1,234.5");
    expect(M.get("a")).toBe(1);
    con("es");
    expect(N.format(1234.5)).toBe("1.234,5");
    expect(Object.keys(localized(() => Object.freeze({ z: 1 })))).toEqual(["z"]);
  });
});

it("la cookie solo acepta los idiomas que existen", () => {
  expect(localeForVisit({ cookie: "a=1; sh_locale=es" })).toBe("es");
  expect(localeForVisit({ cookie: "x_sh_locale=es" })).toBe("en");
  expect(localeForVisit({ cookie: "sh_locale=fr" })).toBe("en");
  expect(localeForVisit({ cookie: undefined })).toBe("en");
});
