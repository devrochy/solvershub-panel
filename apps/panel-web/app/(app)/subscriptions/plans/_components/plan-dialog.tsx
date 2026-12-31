"use client";

import { useState, type FormEvent } from "react";
import { Pencil } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { MinimoPagoEnLineaOut, PlanOut } from "@/lib/api/types";
import { formatMoney } from "@/lib/format";
import {
  PERIODICIDADES_DE_PLAN,
  avisoDeMinimo,
  cuerpoDePlan,
  formularioDePlan,
  permiteProbar,
  type PlanFormulario,
} from "@/lib/planes";
import { codigoDesdeNombre, periodicidadLabel } from "@/lib/suscripciones-admin";
import { t, tr } from "@/lib/i18n";

/**
 * Alta y edición de un plan del catálogo de Suscripciones (HU-SUB-31). Guardar un plan bajo el mínimo
 * de la pasarela avisa pero no bloquea: ese cobro se hará por transferencia. Editar no toca lo ya
 * vendido: las suscripciones inscritas conservan su precio. En Planes lo abre la fila (`?plan=`, SUS-10):
 * con `abierto` no dibuja su botón. El código de un plan nuevo sale del nombre hasta que se edita a mano;
 * el de un plan que existe no cambia al renombrarlo (es único en el negocio).
 */
export function PlanDialog({
  plan,
  minimo = null,
  moneda = "COP",
  abierto,
  onAbierto,
}: {
  plan?: PlanOut;
  abierto?: boolean;
  onAbierto?: (abierto: boolean) => void;
  /** Mínimo del pago en línea según el servidor; `null` = no se pudo saber, sin aviso. */
  minimo?: Pick<MinimoPagoEnLineaOut, "minimo" | "cuentas_de_transferencia"> | null;
  moneda?: string;
}) {
  const router = useRouter();
  const [openPropio, setOpenPropio] = useState(false);
  const controlado = abierto !== undefined;
  const open = controlado ? abierto : openPropio;
  const setOpen = (v: boolean) => (controlado ? onAbierto?.(v) : setOpenPropio(v));
  const [codigoTocado, setCodigoTocado] = useState(Boolean(plan));
  const [form, setForm] = useState<PlanFormulario>(() => formularioDePlan(plan));
  const [status, setStatus] = useState<{ loading?: boolean; error?: string }>({});
  const monedaDelPlan = plan?.moneda ?? moneda;
  const puedeProbar = permiteProbar(form.precio);
  const aviso = avisoDeMinimo({ precio: Number(form.precio), periodo: form.periodicidad }, minimo, monedaDelPlan);

  function cambiar<K extends keyof PlanFormulario>(campo: K, valor: PlanFormulario[K]) {
    setForm((actual) => ({ ...actual, [campo]: valor }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const r = cuerpoDePlan(puedeProbar ? form : { ...form, trial_dias: "0" }, plan ?? null, moneda);
    if ("error" in r) {
      setStatus({ error: r.error });
      return;
    }
    setStatus({ loading: true });
    const res = await fetch(plan ? `/api/pack/pack_subscriptions/planes/${plan.id}` : "/api/pack/pack_subscriptions/planes", {
      method: plan ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(r.cuerpo),
    }).catch(() => null);
    if (!res) {
      setStatus({ error: t("Couldn't reach the server.") });
      return;
    }
    const json = (await res.json().catch(() => ({}))) as { error?: unknown };
    if (!res.ok) {
      setStatus({ error: typeof json.error === "string" && json.error ? json.error : t("Couldn't save the plan.") });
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
          setForm(formularioDePlan(plan));
          setCodigoTocado(Boolean(plan));
          setStatus({});
        }
        setOpen(siguiente);
      }}
    >
      {!controlado && (
        <DialogTrigger asChild>
          {plan ? (
            <Button aria-label={t("Edit {nombre}", { nombre: plan.nombre })} size="icon" title={t("Edit")} variant="outline">
              <Pencil className="h-4 w-4" aria-hidden />
            </Button>
          ) : (
            <Button variant="accent">{t("New plan")}</Button>
          )}
        </DialogTrigger>
      )}
      <DialogContent
        title={plan ? t("Edit plan") : t("New plan")}
        description={
          plan
            ? t("Changes apply to those who sign up from now on: existing subscriptions keep their price.")
            : t("What the agent offers and charges: name, price and how often it's paid.")
        }
        className="max-w-xl"
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <Field label={t("Name")} htmlFor="plan-nombre" required>
            <Input
              id="plan-nombre"
              value={form.nombre}
              onChange={(e) => {
                const nombre = e.target.value;
                setForm((actual) => ({ ...actual, nombre, codigo: codigoTocado ? actual.codigo : codigoDesdeNombre(nombre) }));
              }}
              maxLength={120}
              required
            />
          </Field>
          <Field label={t("What it includes")} htmlFor="plan-descripcion">
            <Input id="plan-descripcion" value={form.descripcion} onChange={(e) => cambiar("descripcion", e.target.value)} maxLength={2000} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t("Price ({monedaDelPlan})", { monedaDelPlan })} htmlFor="plan-precio" help={t("$0 = free plan.")}>
              <Input
                id="plan-precio"
                type="number"
                step="0.01"
                min={0}
                value={form.precio}
                onChange={(e) => cambiar("precio", e.target.value)}
              />
            </Field>
            <Field label={t("Billing period")} htmlFor="plan-periodicidad">
              <Select id="plan-periodicidad" value={form.periodicidad} onChange={(e) => cambiar("periodicidad", e.target.value)}>
                {PERIODICIDADES_DE_PLAN.map((p) => (
                  <option key={p} value={p}>
                    {periodicidadLabel(p)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label={t("Trial days")}
              htmlFor="plan-prueba"
              help={puedeProbar ? undefined : t("Only a $0 plan has a trial.")}
            >
              <Input
                id="plan-prueba"
                type="number"
                min={0}
                max={365}
                value={puedeProbar ? form.trial_dias : "0"}
                onChange={(e) => cambiar("trial_dias", e.target.value)}
                disabled={!puedeProbar}
              />
            </Field>
          </div>
          <Checkbox
            id="plan-activo"
            label={t("Offer this plan to new customers")}
            checked={form.activo}
            onCheckedChange={(v) => cambiar("activo", v)}
          />

          <details className="text-sm" open={Boolean(status.error && !form.codigo.trim())}>
            <summary className="w-fit cursor-pointer text-link hover:underline">{t("Advanced")}</summary>
            <div className="mt-3">
              {/* Sin `required`: dentro de un <details> cerrado el navegador no podría enfocarlo; lo valida cuerpoDePlan. */}
              <Field label={t("Code")} htmlFor="plan-codigo" help={t("Identifies the plan; it can't repeat in your business. It comes from the name.")}>
                <Input
                  id="plan-codigo"
                  value={form.codigo}
                  onChange={(e) => {
                    setCodigoTocado(true);
                    cambiar("codigo", e.target.value);
                  }}
                  maxLength={40}
                />
              </Field>
            </div>
          </details>

          {aviso && (
            <div role="status" className="rounded-lg border border-status-warning-border bg-status-warning-bg p-3 text-sm text-body">
              <p className="font-medium text-headline">{t("This plan can't be charged with a payment link")}</p>
              <p className="mt-1">{aviso.mensaje}</p>
              {aviso.sinCuentas && (
                <p className="mt-1">
                  {tr("You haven't set up transfer accounts yet: without them the customer wouldn't know how to pay. <0>Set them up</0>", {}, [(dentro) => <Link href="/skills/pack_commerce" className="font-medium underline underline-offset-2">{dentro}</Link>])}
                </p>
              )}
              {aviso.alternativas.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span>{t("With a longer billing period it does reach the minimum:")}</span>
                  {aviso.alternativas.map((a) => (
                    <Button
                      key={a.value}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setForm((actual) => ({ ...actual, periodicidad: a.value, precio: String(a.precio) }))}
                    >
                      {t("{label} at {money}", { label: a.label, money: formatMoney(a.precio, monedaDelPlan) })}
                    </Button>
                  ))}
                </div>
              )}
              <p className="mt-2 text-xs text-text-soft">{t("You can save it anyway: that charge will be made by bank transfer.")}</p>
            </div>
          )}

          <FormFeedback error={status.error} />

          <div className="mt-2 flex justify-end gap-2">
            <DialogClose asChild>
              <Button type="button" variant="outline">
                {t("Cancel")}
              </Button>
            </DialogClose>
            <Button type="submit" variant="accent" disabled={status.loading}>
              {status.loading ? t("Saving…") : t("Save plan")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}


/** El editor de un plan abierto desde su fila (`?plan=`): al cerrarse, la URL vuelve a la lista. */
export function EditorDePlan({
  plan,
  minimo,
  moneda,
}: {
  plan: PlanOut;
  minimo?: Pick<MinimoPagoEnLineaOut, "minimo" | "cuentas_de_transferencia"> | null;
  moneda?: string;
}) {
  const router = useRouter();
  return (
    <PlanDialog
      key={plan.id}
      plan={plan}
      minimo={minimo}
      moneda={moneda}
      abierto
      onAbierto={(v) => {
        if (!v) router.replace("/subscriptions/plans", { scroll: false });
      }}
    />
  );
}
