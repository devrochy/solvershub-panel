import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

import es from "./es.json";

const RAIZ = join(__dirname, "../..");
const CATALOGO: Record<string, string> = es;
const DIRS = ["app", "components", "lib"];

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) return nombre === "i18n" && dir.endsWith("lib") ? [] : archivos(ruta);
    return /\.tsx?$/.test(nombre) && !/\.(test|d)\.tsx?$/.test(nombre) ? [ruta] : [];
  });
}

const VISIBLES = /^(title|label|placeholder|alt|aria-label|description|hint|help|ayuda|titulo|texto|etiqueta|descripcion)$/;
const ESPANOL =
  /[áéíóúñ¿¡]|\b(el|la|los|las|una|del|para|con|sin|por|que|tu|tus|este|esta|guardar|cancelar|editar|nuevo|nueva|cargando|cerrar|volver|buscar)\b/i;

/**
 * Una sola pasada por archivo, que es lo que cuesta:
 * - `usadas`: llaves de `t()` y `tr()` importadas de `@/lib/i18n` (con su alias, si lo tienen).
 * - `sueltos`: textos en español escritos a mano en el JSX, fuera de `t()`.
 */
function analizar(): { usadas: Map<string, string>; sueltos: string[] } {
  const usadas = new Map<string, string>();
  const sueltos: string[] = [];
  for (const ruta of DIRS.flatMap((d) => archivos(join(RAIZ, d)))) {
    const texto = readFileSync(ruta, "utf8");
    const esTsx = ruta.endsWith(".tsx");
    const traduce = texto.includes('"@/lib/i18n"');
    if (!traduce && !esTsx) continue;
    const sf = ts.createSourceFile(ruta, texto, ts.ScriptTarget.Latest, false, esTsx ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const nombres = new Set<string>();
    for (const s of sf.statements) {
      if (!ts.isImportDeclaration(s) || (s.moduleSpecifier as ts.StringLiteral).text !== "@/lib/i18n") continue;
      const enlaces = s.importClause?.namedBindings;
      if (enlaces && ts.isNamedImports(enlaces)) {
        for (const e of enlaces.elements) if (/^tr?$/.test((e.propertyName ?? e.name).text)) nombres.add(e.name.text);
      }
    }
    const visitar = (n: ts.Node): void => {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && nombres.has(n.expression.text)) {
        const [llave] = n.arguments;
        if (llave && ts.isStringLiteralLike(llave)) usadas.set(llave.text, ruta);
      }
      const visible = ts.isJsxText(n)
        ? n.text.trim()
        : ts.isJsxAttribute(n) && n.initializer && ts.isStringLiteral(n.initializer) && VISIBLES.test(n.name.getText(sf))
          ? n.initializer.text
          : "";
      if (visible && /[a-z]{3}/i.test(visible) && ESPANOL.test(visible)) sueltos.push(`${ruta.slice(RAIZ.length + 1)}: ${visible}`);
      ts.forEachChild(n, visitar);
    };
    visitar(sf);
  }
  return { usadas, sueltos };
}

const marcas = (s: string) => [...new Set(s.match(/\{\w+\}|<\/?\d+>/g) ?? [])].sort().join(" ");

describe("catálogo en español", () => {
  // Aquí y no dentro de una prueba: recorrer la interfaz no gasta el límite de tiempo de ninguna.
  const { usadas, sueltos } = analizar();

  it("tiene cada texto que usa la interfaz", () => {
    const faltan = [...usadas].filter(([llave]) => !(llave in CATALOGO)).map(([llave, ruta]) => `${ruta.slice(RAIZ.length + 1)}: ${llave}`);
    expect(faltan).toEqual([]);
  });

  it("no guarda textos que ya nadie usa", () => {
    expect(Object.keys(CATALOGO).filter((llave) => !usadas.has(llave))).toEqual([]);
  });

  it("conserva los datos y las marcas de cada texto", () => {
    const distintas = Object.entries(CATALOGO).filter(([llave, texto]) => marcas(llave.split("||")[0]) !== marcas(texto));
    expect(distintas).toEqual([]);
  });

  it("no hay textos en español escritos a mano en la interfaz", () => {
    // Datos de ejemplo de una dirección o del catálogo de componentes.
    expect(sueltos.filter((x) => !x.includes("Cra 7 #10-20"))).toEqual([]);
  });
});
