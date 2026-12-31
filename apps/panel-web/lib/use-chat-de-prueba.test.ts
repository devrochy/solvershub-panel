import { describe, expect, it } from "vitest";

import { errorDeLaPrueba, mensajesContestados, SIN_RESPUESTA_AHORA } from "@/lib/use-chat-de-prueba";

describe("chat de prueba: errores", () => {
  it("un fallo del servicio no muestra «Error 500»; lo que explica la API sí", () => {
    expect(errorDeLaPrueba(500, "Error 500")).toBe(SIN_RESPUESTA_AHORA());
    expect(errorDeLaPrueba(undefined, undefined)).toBe(SIN_RESPUESTA_AHORA());
    expect(errorDeLaPrueba(404, "Error 404")).toBe(SIN_RESPUESTA_AHORA());
    expect(errorDeLaPrueba(429, "Llegaste al límite de pruebas de hoy.")).toBe("Llegaste al límite de pruebas de hoy.");
  });

  it("un mensaje sin respuesta no cuenta como prueba", () => {
    expect(
      mensajesContestados([
        { role: "user", text: "Hola" },
        { role: "assistant", text: "¡Hola!" },
        { role: "user", text: "¿Precio?", sinRespuesta: true },
      ]),
    ).toBe(1);
  });
});
