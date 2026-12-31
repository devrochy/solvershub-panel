import { expect, it } from "vitest";

/**
 * Ningún módulo de la interfaz puede resolver un texto al importarse: en el servidor se quedaría en el idioma de la
 * primera petición para todas las demás. Se importan todos con el guardia de `lib/testing/setup.ts` encendido.
 */
const MODULOS = import.meta.glob(["../../app/**/*.{ts,tsx}", "../../components/**/*.{ts,tsx}", "../**/*.{ts,tsx}", "!../**/*.test.*", "!../../app/**/*.test.*", "!../../components/**/*.test.*", "!../testing/**", "!../**/*.d.ts"]);

const estado = (globalThis as unknown as { __shI18n: { importando: boolean } }).__shI18n;

it("ningún módulo resuelve textos al importarse", async () => {
  estado.importando = true;
  const malos: string[] = [];
  try {
    for (const [ruta, importar] of Object.entries(MODULOS)) {
      // Lo que no se puede cargar en Node (fuentes de Next) no cuenta: aquí solo se busca el aviso del guardia.
      await importar().catch((e: Error) => {
        if (e.message.includes("localized()")) malos.push(`${ruta}: ${e.message}`);
      });
    }
  } finally {
    estado.importando = false;
  }
  expect(malos).toEqual([]);
}, 300_000);
