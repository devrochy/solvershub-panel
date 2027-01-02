import { redirect } from "next/navigation";

import { WawebPanel } from "@/app/(app)/connections/_components/waweb-panel";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { PageHeader } from "@/components/ui/page-header";
import { apiFetch } from "@/lib/api/server";
import type { WawebState } from "@/lib/api/types";
import { unicaDeTipo } from "@/lib/conexion-ficha";
import { cargarConsola } from "@/lib/conexion-ficha-servidor";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("WhatsApp with QR") };
}

/**
 * Alta de WhatsApp Web (HU-UX-09). La conexión nace al vincular el número: si ya existe, su
 * ficha (Estado); si no, el aviso de riesgo y el QR.
 */
export default async function WawebPage() {
  const consola = await cargarConsola();
  const existente = consola.ok ? unicaDeTipo(consola.data.items, "whatsapp_waweb") : null;
  if (existente) redirect(`/connections/${existente.id}/status`);

  const res = await apiFetch<WawebState>("/admin/meta/waweb");
  if (!res.ok) {
    return <ErrorDeCarga titulo={t("Couldn't prepare WhatsApp with QR")} detalle={res.error} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("Connect WhatsApp with QR")} description={t("Link a phone's WhatsApp by scanning a code, like in WhatsApp Web.")} />

      <WawebPanel initial={res.data} />
    </div>
  );
}
