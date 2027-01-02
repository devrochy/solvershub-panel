import { reenviarA } from "@/app/api/feedback/proxy";

/** Chat de ayuda (SPEC-64, HU-AYU-05): preguntas de ejemplo para la sección donde se abre. */
export async function GET(request: Request) {
  const seccion = new URL(request.url).searchParams.get("section")?.slice(0, 80);
  return reenviarA(`/ayuda${seccion ? `?seccion=${encodeURIComponent(seccion)}` : ""}`, { method: "GET" });
}
