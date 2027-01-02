import { reenviarMultipart } from "@/lib/api/multipart";
import { t } from "@/lib/i18n";

/** BFF: sube una foto del inmueble (HU-INMO-11, fotos con el almacenamiento del core). */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: t("Invalid property.") }, { status: 400 });
  return reenviarMultipart(request, `/pack/inmobiliario/inmuebles/${id}/fotos`);
}
