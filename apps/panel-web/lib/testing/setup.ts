// Setup común de vitest (vitest.config.mts › setupFiles).
//
// `/pure`: solo la configuración, sin el `cleanup` automático tras cada test, que algunos archivos evitan a propósito
// (catalogo-a11y renderiza una sola vez para todo el archivo).
import { configure } from "@testing-library/react/pure";

// `findBy*` y `waitFor` esperan 1 s por defecto. En el runner self-hosted (8 núcleos compartidos con otros 7 runners)
// un render con fetch simulado tardó 1,6–3 s y la campana fallaba sin el contador (2026-12-08 a 2026-12-18). Solo cambia
// cuánto se espera antes de fallar: un test que pasa no tarda más.
configure({ asyncUtilTimeout: 5_000 });
