"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { PlanOut, PromocionOut } from "@/lib/api/types";
import { cuerpoDePromocion, formularioDePromocion, type PromocionFormulario } from "@/lib/promociones";
import { t } from "@/lib/i18n";

/**
 * Alta y edición de una promoción (HU-SUB-34). Editar no toca lo ya canjeado: quien usó el código
 * conserva su descuento. En la lista lo abre la fila (`?promocion=`): con `abierto` no dibuja su botón.
 */
export function PromocionDialog({
  promocion,
  planes,
  abierto,
  onAbierto,
}: {
  promocion?: PromocionOut;
  planes: Pick<PlanOut, "id" | "nombre" | "activo">[];
  abierto?: boolean;
  onAbierto?: (abierto: boolean) => void;
}) {
  const router = useRouter();
  const [openPropio, setOpenPropio] = useState(false);
  const controlado = abierto !== undefined;
  const open = controlado ? abierto : openPropio;
  const setOpen = (v: boolean) => (controlado ? onAbierto?.(v) : setOpenPropio(v));
  const [form, setForm] = useState<PromocionFormulario>(() => formularioDePromocion(promocion));
  const [status, setStatus] = useState<{ loading?: boolean; error?: string }>({});
  const esPorcentaje = form.tipo_descuento === "porcentaje";

  function cambiar<K extends keyof PromocionFormulario>(campo: K, valor: PromocionFormulario[K]) {
    setForm((actual) => ({ ...actual, [campo]: valor }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const r = cuerpoDePromocion(form);
    if ("error" in r) {
      setStatus({ error: r.error });
      return;
    }
    setStatus({ loading: true });
    const res = await fetch(
      promocion ? `/api/pack/pack_subscriptions/promociones/${promocion.id}` : "/api/pack/pack_subscriptions/promociones",
      {
        method: promocion ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(r.cuerpo),
      },
    ).catch(() => null);
    if (!res) {
      setStatus({ error: t("Couldn't reach the server.") });
      return;
    }
    const json = (await res.json().catch(() => ({}))) as { error?: unknown };
    if (!res.ok) {
      setStatus({
        error:
          res.status === 409
            ? t("You already have a promotion with that code. Choose another.")
            : typeof json.error === "string" && json.error
              ? json.error
              : t("Couldn't save the promotion."),
      });
      return;
    }
    setStatus({});
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(siguiente) => {
        if (siguiente) {
          setForm(formularioDePromocion(promocion));
          setStatus({});
        }
        setOpen(siguiente);
      }}
    >
      {!controlado && (
        <DialogTrigger asChild>
          <Button variant="accent">{t("New promotion")}</Button>
        </DialogTrigger>
      )}
      <DialogContent
        title={promocion ? t("Edit promotion") : t("New promotion")}
        description={
          promocion
            ? t("Changes apply to those who redeem it from now on: redemptions already made keep their discount.")
            : t("A discount the customer redeems with a code when signing up for a plan.")
        }
        className="max-w-xl"
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <Field label={t("Name")} htmlFor="promo-etiqueta" required help={t("Only you see it, for example “Launch”.")}>
            <Input
              id="promo-etiqueta"
              value={form.etiqueta}
              onChange={(e) => cambiar("etiqueta", e.target.value)}
              maxLength={80}
              required
            />
          </Field>
          <Field label={t("Code")} htmlFor="promo-codigo" help={t("The customer types it. 3 to 40 letters, numbers, - or _; not case-sensitive.")}>
            <Input
              id="promo-codigo"
              value={form.codigo}
              onChange={(e) => cambiar("codigo", e.target.value)}
              maxLength={40}
              autoCapitalize="none"
              autoComplete="off"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t("Discount type")} htmlFor="promo-tipo">
              <Select
                id="promo-tipo"
                value={form.tipo_descuento}
                onChange={(e) => {
                  const tipo = e.target.value as PromocionFormulario["tipo_descuento"];
                  setForm((actual) => ({ ...actual, tipo_descuento: tipo, periodos: tipo === "monto" ? "1" : actual.periodos }));
                }}
              >
                <option value="porcentaje">{t("Percentage")}</option>
                <option value="monto">{t("Fixed amount")}</option>
              </Select>
            </Field>
            <Field
              label={esPorcentaje ? t("Discount (%)") : t("Discount ($)")}
              htmlFor="promo-valor"
              help={esPorcentaje ? t("A number from 1 to 99.") : undefined}
              required
            >
              <Input
                id="promo-valor"
                type="number"
                min={esPorcentaje ? 1 : 0.01}
                max={esPorcentaje ? 99 : undefined}
                step={esPorcentaje ? 1 : 0.01}
                value={form.valor}
                onChange={(e) => cambiar("valor", e.target.value)}
                required
              />
            </Field>
            <Field
              label={t("Charges it discounts")}
              htmlFor="promo-periodos"
              help={esPorcentaje ? t("From 1 to 12.") : t("A fixed amount discounts a single charge.")}
            >
              <Input
                id="promo-periodos"
                type="number"
                min={1}
                max={12}
                value={esPorcentaje ? form.periodos : "1"}
                onChange={(e) => cambiar("periodos", e.target.value)}
                disabled={!esPorcentaje}
              />
            </Field>
          </div>
          <Field label={t("Plan it applies to")} htmlFor="promo-plan">
            <Select id="promo-plan" value={form.plan_id} onChange={(e) => cambiar("plan_id", e.target.value)}>
              <option value="">{t("Any paid plan")}</option>
              {planes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.activo ? p.nombre : t("{nombre} (not offered)", { nombre: p.nombre })}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t("Valid from")} htmlFor="promo-desde" help={t("Empty = right away.")}>
              <Input id="promo-desde" type="date" value={form.desde} onChange={(e) => cambiar("desde", e.target.value)} />
            </Field>
            <Field label={t("Valid until")} htmlFor="promo-hasta" help={t("Last day. Empty = no end date.")}>
              <Input id="promo-hasta" type="date" value={form.hasta} min={form.desde || undefined} onChange={(e) => cambiar("hasta", e.target.value)} />
            </Field>
            <Field label={t("Redemption limit")} htmlFor="promo-max" help={t("Empty = no limit.")}>
              <Input
                id="promo-max"
                type="number"
                min={1}
                step={1}
                value={form.max_canjes}
                onChange={(e) => cambiar("max_canjes", e.target.value)}
              />
            </Field>
          </div>
          <Checkbox
            id="promo-activa"
            label={t("Apply this promotion (if you pause it, its code won't work)")}
            checked={form.activa}
            onCheckedChange={(v) => cambiar("activa", v)}
          />

          <FormFeedback error={status.error} />

          <div className="mt-2 flex justify-end gap-2">
            <DialogClose asChild>
              <Button type="button" variant="outline">
                {t("Cancel")}
              </Button>
            </DialogClose>
            <Button type="submit" variant="accent" disabled={status.loading}>
              {status.loading ? t("Saving…") : t("Save promotion")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** El editor de una promoción abierto desde su fila (`?promocion=`): al cerrarse, la URL vuelve a la lista. */
export function EditorDePromocion({
  promocion,
  planes,
}: {
  promocion: PromocionOut;
  planes: Pick<PlanOut, "id" | "nombre" | "activo">[];
}) {
  const router = useRouter();
  return (
    <PromocionDialog
      key={promocion.id}
      promocion={promocion}
      planes={planes}
      abierto
      onAbierto={(v) => {
        if (!v) router.replace("/subscriptions/plans/promotions", { scroll: false });
      }}
    />
  );
}
