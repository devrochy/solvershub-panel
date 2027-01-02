// Setup común de vitest (vitest.config.mts › setupFiles).
//
// `/pure`: solo la configuración, sin el `cleanup` automático tras cada test, que algunos archivos evitan a propósito
// (catalogo-a11y renderiza una sola vez para todo el archivo).
import { configure } from "@testing-library/react/pure";
import { beforeAll } from "vitest";

import es from "@/lib/i18n/es.json";
import type { Locale } from "@/lib/i18n/locale";

// `findBy*` y `waitFor` esperan 1 s por defecto. En el runner self-hosted (8 núcleos compartidos con otros 7 runners)
// un render con fetch simulado tardó 1,6–3 s y la campana fallaba sin el contador (2026-12-08 a 2026-12-18). Solo cambia
// cuánto se espera antes de fallar: un test que pasa no tarda más.
configure({ asyncUtilTimeout: 5_000 });

// Las pruebas corren en español: así cada texto que comprueban también valida su entrada en `lib/i18n/es.json`.
// Mientras se importan los módulos, `t()` falla: una constante resuelta ahí se quedaría en un solo idioma.
const i18n = { fijo: "es" as Locale, importando: true, es: es as Record<string, string> };
(globalThis as unknown as { __shI18n?: typeof i18n }).__shI18n = i18n;
beforeAll(() => {
  i18n.importando = false;
});
