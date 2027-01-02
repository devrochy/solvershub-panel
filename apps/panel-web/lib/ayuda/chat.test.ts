import { describe, expect, it } from "vitest";

import { hrefDeFuente, leerRespuesta, seccionDeAyuda, textoDeRespuesta } from "@/lib/ayuda/chat";

const plano = (md: string) =>
  leerRespuesta(md).map((b) =>
    b.tipo === "parrafo"
      ? b.trozos.map((t) => t.texto).join("")
      : b.items.map((i) => [i.trozos.map((t) => t.texto).join(""), ...i.sub.map((s) => s.map((t) => t.texto).join(""))]),
  );

describe("leerRespuesta", () => {
  it("separa párrafos, pasos numerados y subpuntos", () => {
    const md = "Para conectar **WhatsApp**:\n\n1. Entra a **Conexiones**.\n   - Solo el dueño.\n2. Pulsa `Agregar`\n   y espera.\n\nListo.";
    expect(plano(md)).toEqual(["Para conectar WhatsApp:", [["Entra a Conexiones.", "Solo el dueño."], ["Pulsa Agregar y espera."]], "Listo."]);
  });

  it("los pasos separados por una línea vacía siguen siendo una sola lista", () => {
    expect(plano("1. Uno\n\n2. Dos\n\n3. Tres")).toEqual([[["Uno"], ["Dos"], ["Tres"]]]);
  });

  it("una lista que sigue tras un párrafo conserva su número", () => {
    const [, , lista] = leerRespuesta("1. Uno\n\nUn aviso.\n\n2. Dos");
    expect(lista).toMatchObject({ tipo: "lista", desde: 2 });
  });

  it("el HTML queda como texto y un enlace pierde su dirección", () => {
    expect(plano('<img src=x onerror="alert(1)"> y [aquí](javascript:alert(1))')[0]).toBe('<img src=x onerror="alert(1)"> y aquí');
  });

  it("no se traga asteriscos sueltos ni un texto vacío", () => {
    expect(plano("2 ** 3 y *nada*")).toEqual(["2 ** 3 y *nada*"]);
    expect(leerRespuesta("\n\n")).toEqual([]);
  });
});

it("la fuente abre su sección de la guía", () => {
  expect(hrefDeFuente({ slug: "02-guia/01-x", ancla: "2-pasos" })).toBe("/help/02-guia/01-x#2-pasos");
  expect(hrefDeFuente({ slug: "", ancla: "" })).toBe("/help");
});

it("un resultado sin redacción usa el texto del panel, no el de la API", () => {
  expect(textoDeRespuesta({ resultado: "sin_respuesta", respuesta: "No encontré eso…" })).toContain("Prueba con otras palabras");
  expect(textoDeRespuesta({ resultado: "respondida", respuesta: "Pulsa." })).toBe("Pulsa.");
  expect(textoDeRespuesta({ resultado: "respondida", respuesta: null })).toBe("Esta respuesta ya no está guardada.");
});

it("la sección de las sugerencias sale de la pantalla", () => {
  expect(seccionDeAyuda("/connections/abc")).toBe("connections");
  expect(seccionDeAyuda("/agents/collaboration")).toBe("agents");
  expect(seccionDeAyuda("/no-existe")).toBeNull();
});
