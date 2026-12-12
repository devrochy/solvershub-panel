import { reenviarMultipart } from "@/lib/api/multipart";

/** BFF: vista previa (`?modo=vista-previa`) o importación del CSV de inmuebles (HU-INMO-11). */
export async function POST(request: Request) {
  const vistaPrevia = new URL(request.url).searchParams.get("modo") === "vista-previa";
  return reenviarMultipart(request, `/pack/inmobiliario/importacion${vistaPrevia ? "/vista-previa" : ""}`);
}
