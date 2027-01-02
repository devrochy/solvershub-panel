import Link from "next/link";

import { SeccionFicha } from "@/app/(app)/connections/_components/seccion-ficha";
import { CostosTwilioSeccion } from "@/app/(app)/connections/_components/twilio/costos-twilio";
import { ErrorDeCarga } from "@/components/domain/error-de-carga";
import { MetaCosts } from "@/components/domain/meta-costs";
import { TablaResponsiva } from "@/components/domain/tabla-responsiva";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api/server";
import type { CostsResponse, Me } from "@/lib/api/types";
import { costosDeLaCuenta, numerosDeLaCuenta } from "@/lib/conexion-ficha";
import { fichaDePestana } from "@/lib/conexion-ficha-servidor";
import { formatNumber, formatUsd } from "@/lib/format";
import { t } from "@/lib/i18n";

export function generateMetadata() {
  return { title: t("Costs") };
}

type CuentaDeCreditos = { id: string; label: string | null; channel: string; business_id: string | null };

/**
 * Costos de WhatsApp de la cuenta de Meta del número (30 días, CON-17); los de Twilio, por moneda, en su sección: el total arriba, el
 * consumo por número y los créditos. Los costos de todo el negocio están en Plataforma › Costos técnicos (solo master).
 */
export default async function CostosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ficha = await fichaDePestana(id, "costos");
  if (ficha?.tipo === "whatsapp_twilio") return <CostosTwilioSeccion connectionId={id} />;
  const metaId = ficha?.conexion.meta_connection_id;
  if (!ficha || !metaId) return null;
  const [res, creditosRes, me] = await Promise.all([
    apiFetch<CostsResponse>("/admin/costs"),
    apiFetch<{ connections: CuentaDeCreditos[] }>("/admin/costs/meta/credits"),
    apiFetch<Me>("/admin/me"),
  ]);
  const esMaster = me.ok && me.data.role === "master";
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
  // Meta factura por número visible; `external_id` es el id del número y queda de respaldo.
  const numeros = numerosDeLaCuenta(ficha.consola.items, metaId).map((c) => c.display_phone_number ?? c.external_id);
  const todos = res.data.meta?.by_phone ?? [];
  const propios = costosDeLaCuenta(todos, numeros);
  // Si ningún número de la consola coincide (Meta aún no sincronizó el número visible), se muestra
  // el consumo de todo el negocio y se dice.
  const separado = propios.length > 0 || todos.length === 0;
  const porNumero = separado ? propios : todos;
  const total = porNumero.reduce((suma, r) => suma + r.cost, 0);
  const mensajes = porNumero.reduce((suma, r) => suma + r.volume, 0);
  const cuentas = creditosRes.ok ? creditosRes.data.connections.filter((c) => c.id === metaId) : [];

  return (
    <SeccionFicha
      titulo={porNumero.length > 0 ? t("{usd} in 30 days", { usd: formatUsd(total) }) : t("Costs")}
      descripcion={
        porNumero.length > 0
          ? (separado ? t("What Meta charged for {number} messages from this account in the last 30 days.", { number: formatNumber(mensajes) }) : t("What Meta charged for {number} messages from the whole business in the last 30 days.", { number: formatNumber(mensajes) }))
          : t("What Meta charges for this account's messages in the last 30 days.")
      }
      acciones={
        esMaster ? (
          <Button asChild variant="ghost">
            <Link href="/costs">{t("Business technical costs")}</Link>
          </Button>
        ) : undefined
      }
    >
      {!separado && (
        <p className="text-sm text-text-soft">{t("We couldn't separate this account's numbers: showing those for the whole business.")}</p>
      )}
      <TablaResponsiva
        etiqueta={t("Cost by number")}
        caption={separado ? t("WhatsApp cost per number for this account (30 days)") : t("WhatsApp cost per number for the business (30 days)")}
        columns={[
          { key: "numero", header: t("Number"), cell: (r) => <span className="tabular-nums text-headline">{r.phone_number}</span> },
          { key: "volumen", header: t("Messages"), align: "right", cell: (r) => <span className="tabular-nums text-body">{formatNumber(r.volume)}</span> },
          { key: "costo", header: t("Cost"), align: "right", cell: (r) => <span className="tabular-nums">{formatUsd(r.cost)}</span> },
        ]}
        rows={porNumero}
        getRowKey={(r, i) => `${r.phone_number}-${i}`}
        emptyTitle={t("Meta hasn't recorded any usage yet")}
        emptyDescription={t("Pull Meta's costs to see what it charged.")}
        filaCelular={(r) => ({ titulo: r.phone_number, detalle: t("{number} messages", { number: formatNumber(r.volume) }), fin: formatUsd(r.cost) })}
      />
      <MetaCosts connections={cuentas} />
    </SeccionFicha>
  );
}
