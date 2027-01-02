import { apiFetch } from "@/lib/api/server";
import { puedeEscribirCobranza } from "@/lib/cobranza/permisos";
import { NotesCard } from "../../_components/notes-card";
import type { Nota } from "../../_lib/cartera";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Portfolio notes") };
}

export default async function CarteraNotasPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [notasRes, puedeEditar] = await Promise.all([apiFetch<Nota[]>(`/pack/cobranza/portfolios/${id}/notes`), puedeEscribirCobranza("carteras")]);
  return <NotesCard notes={notasRes.ok ? notasRes.data : []} portfolioId={id} puedeEditar={puedeEditar} />;
}
