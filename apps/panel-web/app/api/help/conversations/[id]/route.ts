import { invalido, reenviarA, UUID } from "@/app/api/feedback/proxy";

type Ctx = { params: Promise<{ id: string }> };

/** Una conversación propia con la ayuda (404 si es de otra persona). */
export async function GET(_request: Request, { params }: Ctx) {
  const { id } = await params;
  if (!UUID.test(id)) return invalido();
  return reenviarA(`/ayuda/conversaciones/${id}`, { method: "GET" });
}
