import { CLAVE_DE_IDEMPOTENCIA, invalido, reenviarA, UUID } from "@/app/api/feedback/proxy";

/** Pregunta a la ayuda. La clave se repite solo al reintentar la misma pregunta: así no se paga dos veces. */
export async function POST(request: Request) {
  const clave = request.headers.get("Idempotency-Key")?.trim() ?? "";
  const cuerpo = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!CLAVE_DE_IDEMPOTENCIA.test(clave) || typeof cuerpo?.pregunta !== "string") return invalido();
  const { conversacion_id: conversacion, ruta } = cuerpo;
  return reenviarA("/ayuda/preguntas", {
    method: "POST",
    idempotencyKey: clave,
    // Solo los campos que la API conoce; `superficie` la pone el servidor del panel.
    json: {
      pregunta: cuerpo.pregunta,
      superficie: "panel",
      ...(typeof conversacion === "string" && UUID.test(conversacion) ? { conversacion_id: conversacion } : {}),
      ...(typeof ruta === "string" ? { ruta: ruta.slice(0, 2000) } : {}),
    },
  });
}
