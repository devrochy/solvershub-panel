/** Catálogo en español. Solo servidor y pruebas: en el navegador llega por `/i18n/<versión>`. */
import { createHash } from "node:crypto";

import es from "./es.json";

export const CATALOGO_ES: Record<string, string> = es;

// `<` escapado: el texto va dentro de un script.
export const SCRIPT_ES = `(globalThis.__shI18n??={}).es=${JSON.stringify(CATALOGO_ES).replaceAll("<", "\\u003c")};`;

export const VERSION_ES = createHash("sha256").update(SCRIPT_ES).digest("hex").slice(0, 12);
