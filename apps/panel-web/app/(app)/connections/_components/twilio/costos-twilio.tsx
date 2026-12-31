import { SeccionFicha } from "@/app/(app)/connections/_components/seccion-ficha";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { apiFetch } from "@/lib/api/server";
import { formatNumber } from "@/lib/format";
import { totalDeMoneda, type CostosTwilio } from "@/lib/conexion-twilio";
import { t } from "@/lib/i18n";

/**
 * Costos de un número de WhatsApp vía Twilio (HU-CONN-13, ADR-0186 §11): lo que Twilio informó por los mensajes de
 * la conexión en 30 días, por moneda. Twilio no documenta si su precio incluye el cargo de Meta: la nota del
 * backend lo dice tal cual.
 */
export async function CostosTwilioSeccion({ connectionId }: { connectionId: string }) {
  const res = await apiFetch<CostosTwilio>(`/admin/connections/twilio/${encodeURIComponent(connectionId)}/costs?dias=30`);
  if (!res.ok) {
    return (
      <SeccionFicha titulo={t("Costs")}>
        {res.status === 403 ? (
          <ErrorDeCarga titulo={t("Your role can't view the business's costs")} />
        ) : (
          <ErrorDeCarga titulo={t("Couldn't load the costs")} detalle={res.error} />
        )}
      </SeccionFicha>
    );
  }
  const { dias, por_moneda: filas, nota } = res.data;
  const mensajes = filas.reduce((suma, f) => suma + f.mensajes, 0);
  const titulo = filas.length === 1 ? t("{totalDeMoneda} in {dias} days", { totalDeMoneda: totalDeMoneda(filas[0]), dias }) : t("Costs");

  return (
    <SeccionFicha
      titulo={titulo}
      descripcion={
        filas.length > 0
          ? t("What Twilio charged for {number} messages from this number in the last {dias} days.", { number: formatNumber(mensajes), dias })
          : t("What Twilio charges for this number's messages in the last {dias} days.", { dias })
      }
    >
      <p className="text-sm text-text-soft">{nota}</p>
      <TablaResponsiva
        etiqueta={t("Cost by currency")}
        caption={t("WhatsApp via Twilio cost by currency ({dias} days)", { dias })}
        columns={[
          { key: "moneda", header: t("Currency"), cell: (r) => <span className="text-headline">{r.moneda}</span> },
          { key: "mensajes", header: t("Messages"), align: "right", cell: (r) => <span className="tabular-nums text-body">{formatNumber(r.mensajes)}</span> },
          { key: "total", header: t("Cost"), align: "right", cell: (r) => <span className="tabular-nums">{totalDeMoneda(r)}</span> },
        ]}
        rows={filas}
        getRowKey={(r) => r.moneda}
        emptyTitle={t("Twilio isn't reporting costs yet")}
        emptyDescription={t("They appear when this number's messages finish being delivered.")}
        filaCelular={(r) => ({ titulo: r.moneda, detalle: t("{number} messages", { number: formatNumber(r.mensajes) }), fin: totalDeMoneda(r) })}
      />
    </SeccionFicha>
  );
}
