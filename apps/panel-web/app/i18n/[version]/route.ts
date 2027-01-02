import { SCRIPT_ES, VERSION_ES } from "@/lib/i18n/catalog";

/** Catálogo en español como script clásico: el layout lo pone en el `<head>` y queda listo antes de hidratar. */
export async function GET(_: Request, { params }: { params: Promise<{ version: string }> }): Promise<Response> {
  const vigente = (await params).version === VERSION_ES;
  return new Response(SCRIPT_ES, {
    headers: {
      "content-type": "text/javascript; charset=utf-8",
      "cache-control": vigente ? "public, max-age=31536000, immutable" : "no-store",
    },
  });
}
