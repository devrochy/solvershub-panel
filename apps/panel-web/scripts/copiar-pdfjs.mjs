#!/usr/bin/env node
// Deja en `public/pdfjs/<versión>/` lo que el lector de PDF carga en el navegador: su proceso aparte, las
// letras estándar y los decodificadores de imagen (HU-TDA-16). Sale del propio panel: la CSP no cambia.
// Corre antes de `dev` y de `build`; la carpeta no se versiona.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ORIGEN = join(RAIZ, "node_modules", "pdfjs-dist");
const { version } = JSON.parse(readFileSync(join(ORIGEN, "package.json"), "utf8"));
const DESTINO = join(RAIZ, "public", "pdfjs", version);

if (!existsSync(join(DESTINO, "LICENSE"))) {
  rmSync(join(RAIZ, "public", "pdfjs"), { recursive: true, force: true });
  mkdirSync(DESTINO, { recursive: true });
  for (const carpeta of ["cmaps", "iccs", "standard_fonts", "wasm"]) cpSync(join(ORIGEN, carpeta), join(DESTINO, carpeta), { recursive: true });
  cpSync(join(ORIGEN, "legacy", "build", "pdf.worker.min.mjs"), join(DESTINO, "pdf.worker.min.mjs"));
  cpSync(join(ORIGEN, "LICENSE"), join(DESTINO, "LICENSE")); // al final: dice que la copia quedó completa
}
