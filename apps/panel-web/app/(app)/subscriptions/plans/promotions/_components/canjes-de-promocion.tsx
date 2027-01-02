"use client";

import { useEffect, useState } from "react";

import { StatusBadge } from "@/components/domain/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import type { CanjeDePromocion, CanjesDePromocionPage, PromocionOut } from "@/lib/api/types";
import { formatDateTime, formatMoney } from "@/lib/format";
import { CANJE_ESTADO } from "@/lib/promociones";
import { t } from "@/lib/i18n";

/**
 * Quién canjeó una promoción (HU-SUB-34): estado de cada canje, cuánto se descontó y cuánto se cobró.
 * Solo se pide al abrirlo (quien lo usa lo monta únicamente abierto), porque la lista ya trae los totales.
 */
export function CanjesDePromocion({
  promocion,
  moneda = "COP",
  zona,
  abierto,
  onAbierto,
}: {
  promocion: PromocionOut;
  moneda?: string;
  /** Zona del negocio: la fecha de cada canje se pinta en ella (ADR-0201). */
  zona?: string;
  abierto: boolean;
  onAbierto: (abierto: boolean) => void;
}) {
  const [estado, setEstado] = useState<{ cargando: boolean; error?: string; canjes: CanjeDePromocion[]; total: number }>({
    cargando: true,
    canjes: [],
    total: 0,
  });

  useEffect(() => {
    let vigente = true;
    fetch(`/api/pack/pack_subscriptions/promociones/${promocion.id}/canjes?page_size=50`)
      .then(async (res) => {
        const json = (await res.json().catch(() => ({}))) as Partial<CanjesDePromocionPage> & { error?: string };
        if (!vigente) return;
        if (!res.ok) {
          setEstado({ cargando: false, error: json.error ?? t("We couldn't load the redemptions."), canjes: [], total: 0 });
          return;
        }
        setEstado({ cargando: false, canjes: json.items ?? [], total: json.total ?? json.items?.length ?? 0 });
      })
      .catch(() => {
        if (vigente) setEstado({ cargando: false, error: t("Couldn't reach the server."), canjes: [], total: 0 });
      });
    return () => {
      vigente = false;
    };
  }, [promocion.id]);

  return (
    <Dialog open={abierto} onOpenChange={onAbierto}>
      <DialogContent
        title={t("Redemptions of “{etiqueta}”", { etiqueta: promocion.etiqueta })}
        description={t("Who used the code, what status it's in and how much was discounted.")}
        className="max-w-2xl"
      >
        {estado.cargando ? (
          <p role="status" className="text-sm text-text-soft">
            {t("Loading redemptions…")}
          </p>
        ) : estado.error ? (
          <p role="alert" className="text-sm text-status-danger-fg">
            {estado.error}
          </p>
        ) : estado.canjes.length === 0 ? (
          <p className="text-sm text-body">{t("Nobody has redeemed this promotion yet.")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">{t("Redemptions of promotion {etiqueta}", { etiqueta: promocion.etiqueta })}</caption>
              <thead>
                <tr className="border-b border-border-soft text-xs text-text-soft">
                  <th scope="col" className="py-2 pr-3 font-medium">
                    {t("Date")}
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    {t("Status")}
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">
                    {t("Discount")}
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    {t("Collected")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {estado.canjes.map((c) => (
                  <tr key={c.id} className="border-b border-border-soft last:border-0">
                    <td className="whitespace-nowrap py-2 pr-3">{formatDateTime(c.creado, zona)}</td>
                    <td className="py-2 pr-3">
                      <StatusBadge value={c.estado} map={CANJE_ESTADO} />
                    </td>
                    <td className="whitespace-nowrap py-2 pr-3 text-right tabular-nums">
                      {c.descuento == null ? "—" : formatMoney(c.descuento, moneda)}
                    </td>
                    <td className="whitespace-nowrap py-2 text-right tabular-nums">{c.monto == null ? "—" : formatMoney(c.monto, moneda)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {estado.total > estado.canjes.length && (
              <p className="mt-2 text-xs text-text-soft">
                {t("Showing the {length} most recent of {total}.", { length: estado.canjes.length, total: estado.total })}
              </p>
            )}
          </div>
        )}
        <div className="mt-4 flex justify-end">
          <DialogClose asChild>
            <Button type="button" variant="outline">
              {t("Close")}
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
