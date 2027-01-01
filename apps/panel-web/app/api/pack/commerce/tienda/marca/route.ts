import { NextResponse } from "next/server";

import { GET as porElProxy } from "@/app/api/pack/[...path]/route";
import { reenviarMultipart } from "@/lib/api/multipart";
import { textoDeLaApi } from "@/lib/api/idioma";
import { t } from "@/lib/i18n";

/** Esta ruta tapa al proxy genérico: la consulta se le devuelve a él. */
export const GET = (request: Request) => porElProxy(request, { params: Promise.resolve({ path: ["commerce", "tienda", "marca"] }) });

/** BFF: manda las páginas de un manual de marca (HU-TDA-16). El proxy genérico de packs solo habla JSON. */
export async function POST(request: Request) {
  const res = await reenviarMultipart(request, "/pack/commerce/tienda/marca");
  if (res.ok) return res;
  const { error } = await res.json();
  if (typeof error === "string") return NextResponse.json({ error }, { status: res.status });
  return NextResponse.json(
    { error: error?.message ? textoDeLaApi(error.message) : t("Something went wrong. Try again."), code: error?.code ?? null, details: error?.details ?? null },
    { status: res.status },
  );
}
