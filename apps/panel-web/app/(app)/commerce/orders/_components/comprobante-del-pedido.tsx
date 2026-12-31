"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { EstadoDeError } from "@/components/ui/estado-de-error";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { datosLeidos, motivosEnPalabras, RESULTADO, type Comprobantes } from "@/lib/comprobantes";
import { formatMoney } from "@/lib/format";
import { toast } from "@/lib/toast-store";
import { t } from "@/lib/i18n";

type Carga = { estado: "cargando" } | { estado: "error"; detalle: string } | { estado: "ok"; datos: Comprobantes };

/**
 * Bloque «Comprobante» del pedido por transferencia (SPEC-48, HU-COM-22): la foto, lo que leyó la
 * visión, el resultado y, si está en revisión, «Confirmar pago» y «Rechazar» (con motivo). Sin
 * comprobante, «Marcar pagado» para el pago que se verificó por fuera (con motivo si está en revisión).
 */
export function ComprobanteDelPedido({
  pedidoId,
  moneda,
  puedeEditar,
}: {
  pedidoId: string;
  moneda: string;
  puedeEditar: boolean;
}) {
  const router = useRouter();
  const confirmar = useConfirm();
  const [carga, setCarga] = useState<Carga>({ estado: "cargando" });
  const [rechazando, setRechazando] = useState(false);
  const [marcando, setMarcando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idMotivo = useId();
  const ruta = `/api/pack/commerce/orders/${pedidoId}`;

  const leer = useCallback(
    () =>
      fetch(`${ruta}/payment-proofs`, { cache: "no-store" })
        .then(async (res) => {
          const cuerpo = await res.json().catch(() => null);
          setCarga(
            res.ok
              ? { estado: "ok", datos: cuerpo as Comprobantes }
              : { estado: "error", detalle: cuerpo?.error ?? t("The server didn't respond.") },
          );
        })
        .catch(() => setCarga({ estado: "error", detalle: t("No connection to the server.||no-hay") })),
    [ruta],
  );

  useEffect(() => {
    void leer();
  }, [leer]);

  function cargar() {
    setCarga({ estado: "cargando" });
    void leer();
  }

  async function enviar(accion: "confirmar" | "rechazar" | "marcar_pagado", { proofId, nota = "" }: { proofId?: string; nota?: string } = {}) {
    setError(null);
    setEnviando(true);
    try {
      const res = await fetch(`${ruta}/payment-status`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ accion, proof_id: proofId ?? null, nota }),
      });
      const cuerpo = await res.json().catch(() => null);
      if (!res.ok) {
        setError(cuerpo?.error ?? t("We couldn't change the payment. Try again."));
        return;
      }
      setCarga({ estado: "ok", datos: cuerpo as Comprobantes });
      setRechazando(false);
      setMarcando(false);
      setMotivo("");
      toast.success(accion === "rechazar" ? t("Receipt rejected.") : t("Payment confirmed."));
      router.refresh();
    } catch {
      setError(t("No connection to the server. Try again."));
    } finally {
      setEnviando(false);
    }
  }

  if (carga.estado === "cargando") {
    return (
      <div aria-busy="true" aria-label={t("Loading receipt")}>
        <Skeleton lines={3} />
      </div>
    );
  }
  if (carga.estado === "error") {
    return (
      <EstadoDeError
        forma="en-linea"
        titulo={t("We couldn't load the receipt")}
        descripcion={t("Check your connection and try again.")}
        detalle={carga.detalle}
        accion={
          <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={cargar}>
            {t("Retry")}
          </Button>
        }
      />
    );
  }
  const { datos } = carga;
  const pagado = datos.payment_status === "pagado";
  // Manda el que espera decisión, aunque después llegara otro que no sirvió. Ya pagado, no queda nada por decidir.
  const ultimo = (pagado ? undefined : datos.items.find((c) => c.status === "en_revision")) ?? datos.items[0];

  if (!ultimo) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-text-soft">
          {datos.payment_status === "devuelto" ? t("The payment was refunded. There's no receipt.") : pagado ? t("The payment was marked by hand, without a receipt.") : t("No receipt yet. The agent asks for it when the customer says they've transferred.")}
        </p>
        {puedeEditar && !pagado && marcando && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-text-soft">{t("The payment is under review: write how you verified it. The agent will be able to tell the customer it's confirmed.")}</p>
            <label htmlFor={idMotivo} className="text-sm font-medium text-headline">
              {t("Reason")}
            </label>
            <Textarea id={idMotivo} value={motivo} maxLength={300} onChange={(e) => setMotivo(e.target.value)} placeholder={t("For example: the transfer shows up at the bank.")} />
            <div className="flex flex-wrap gap-2">
              <Button type="button" className="min-h-11" loading={enviando} disabled={!motivo.trim()} onClick={() => void enviar("marcar_pagado", { nota: motivo.trim() })}>
                {t("Mark as paid")}
              </Button>
              <Button type="button" variant="ghost" className="min-h-11" disabled={enviando} onClick={() => setMarcando(false)}>
                {t("Cancel")}
              </Button>
            </div>
          </div>
        )}
        {puedeEditar && !pagado && !marcando && (
          <div>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              loading={enviando}
              onClick={async () => {
                // Con el pago en revisión el servidor exige el motivo.
                if (datos.payment_status === "en_revision") return setMarcando(true);
                const ok = await confirmar({
                  title: t("Mark the order as paid?"),
                  description: t("Use it if you verified the transfer in your bank. The agent will be able to tell the customer their payment is confirmed."),
                  confirmLabel: t("Mark as paid"),
                });
                if (ok) void enviar("marcar_pagado");
              }}
            >
              {t("Mark as paid")}
            </Button>
          </div>
        )}
        <FormFeedback error={error} />
      </div>
    );
  }

  const resultado = RESULTADO[ultimo.status];
  const motivos = motivosEnPalabras(ultimo.match);
  const leidos = datosLeidos(ultimo.extracted, (n) => formatMoney(n, moneda));
  const enRevision = ultimo.status === "en_revision" && !pagado;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={resultado.tono}>{resultado.label}</Badge>
        {datos.items.length > 1 && <span className="text-sm text-text-soft">{t("{length} receipts", { length: datos.items.length })}</span>}
      </div>
      <div className="flex flex-col gap-4 sm:flex-row">
        {ultimo.image_url ? (
          <a href={ultimo.image_url} target="_blank" rel="noreferrer" className="shrink-0 self-start rounded-md focus-visible:outline-2 focus-visible:outline-focus">
            {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada de vida corta, fuera del optimizador */}
            <img src={ultimo.image_url} alt={t("Receipt the customer sent")} className="max-h-56 w-40 rounded-md border border-border-soft object-contain" />
            <span className="sr-only"> {`(${t("opens the photo in another tab")})`}</span>
          </a>
        ) : (
          <p className="text-sm text-text-soft">{t("The photo is no longer available.")}</p>
        )}
        <div className="flex min-w-0 flex-col gap-2">
          {leidos.length > 0 ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              {leidos.map((d) => (
                <div key={d.label} className="contents">
                  <dt className="text-text-soft">{d.label}</dt>
                  <dd className="tabular-nums text-body">{d.valor}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-text-soft">{t("No data was read from the receipt.")}</p>
          )}
          {motivos.length > 0 && (
            <ul className="list-disc pl-5 text-sm text-body" aria-label={t("Why it wasn't confirmed automatically")}>
              {motivos.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
          {ultimo.review_note && <p className="text-sm text-text-soft">{t("Note: {review_note}", { review_note: ultimo.review_note })}</p>}
        </div>
      </div>
      {puedeEditar && enRevision && !rechazando && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" className="min-h-11" loading={enviando} onClick={() => void enviar("confirmar", { proofId: ultimo.id })}>
            {t("Confirm payment")}
          </Button>
          <Button type="button" variant="outline" className="min-h-11" disabled={enviando} onClick={() => setRechazando(true)}>
            {t("Decline")}
          </Button>
        </div>
      )}
      {puedeEditar && enRevision && rechazando && (
        <div className="flex flex-col gap-2">
          <label htmlFor={idMotivo} className="text-sm font-medium text-headline">
            {t("Rejection reason")}
          </label>
          <Textarea id={idMotivo} value={motivo} maxLength={300} onChange={(e) => setMotivo(e.target.value)} placeholder={t("For example: the amount doesn't match the order.")} />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="danger"
              className="min-h-11"
              loading={enviando}
              disabled={!motivo.trim()}
              onClick={() => void enviar("rechazar", { proofId: ultimo.id, nota: motivo.trim() })}
            >
              {t("Reject receipt")}
            </Button>
            <Button type="button" variant="ghost" className="min-h-11" disabled={enviando} onClick={() => setRechazando(false)}>
              {t("Cancel")}
            </Button>
          </div>
        </div>
      )}
      <FormFeedback error={error} />
    </div>
  );
}
