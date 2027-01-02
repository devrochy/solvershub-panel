import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    globals: true,
    include: ["lib/**/*.test.ts", "lib/**/*.test.tsx", "components/**/*.test.ts", "components/**/*.test.tsx"],
    environment: "node",
    // El logo de Navidad (1 dic – 6 ene) cambia las imágenes del encabezado: sin esto, los tests que cuentan el logo
    // neutro fallaban en toda la temporada. Los de `marca` y `navidad` fijan su propio modo.
    env: { NEXT_PUBLIC_XMAS_DOODLE: "off" },
    // Las fichas con muchas pestañas tardan 2–3 s aisladas; con cobertura y la suite en paralelo en el runner
    // self-hosted pasaban de los 5 s por defecto (agentes-conocimiento, ayuda-pagina, qa/pantallas en main y PRs).
    // Con 15 s volvían a cortarse: /ayuda con axe sobre la página entera tardó 16,5 s (3 s en local) y el `beforeAll`
    // del catálogo, que monta el catálogo entero, pasó de los 10 s de hook (2026-12-08 a 2026-12-18). El tope solo
    // cuenta cuando un test se cuelga: los que pasan no tardan más.
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // `findBy*`/`waitFor` con más espera que el segundo por defecto (ver el archivo).
    setupFiles: ["./lib/testing/setup.ts"],
    // Cobertura (HU-UI-04): `npm run test:coverage`. El CI la publica como artefacto.
    coverage: {
      provider: "v8",
      include: ["lib/**", "components/**"],
      exclude: ["lib/testing/**", "lib/api/schema.d.ts", "**/*.test.*"],
      reporter: ["text-summary", "html"],
      reportsDirectory: "coverage",
    },
  },
});
