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
      setStatus({ error: "No se pudo contactar el servidor." });
      return;
    }
    const json = (await res.json().catch(() => ({}))) as { error?: unknown };
    if (!res.ok) {
      setStatus({
        error:
          res.status === 409
            ? "Ya tienes una promoción con ese código. Elige otro."
            : typeof json.error === "string" && json.error
              ? json.error
              : "No se pudo guardar la promoción.",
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
          <Button variant="accent">Nueva promoción</Button>
        </DialogTrigger>
      )}
      <DialogContent
        title={promocion ? "Editar promoción" : "Nueva promoción"}
        description={
          promocion
            ? "Los cambios aplican a quienes la canjeen desde ahora: los canjes que ya se hicieron conservan su descuento."
            : "Un descuento que el cliente canjea con un código al inscribirse a un plan."
        }
        className="max-w-xl"
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <Field label="Nombre" htmlFor="promo-etiqueta" required help="Solo lo ves tú, por ejemplo «Lanzamiento».">
            <Input
              id="promo-etiqueta"
              value={form.etiqueta}
              onChange={(e) => cambiar("etiqueta", e.target.value)}
              maxLength={80}
              required
            />
          </Field>
          <Field label="Código" htmlFor="promo-codigo" help="Lo escribe el cliente. De 3 a 40 letras, números, - o _; no distingue mayúsculas.">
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
            <Field label="Tipo de descuento" htmlFor="promo-tipo">
              <Select
                id="promo-tipo"
                value={form.tipo_descuento}
                onChange={(e) => {
                  const tipo = e.target.value as PromocionFormulario["tipo_descuento"];
                  setForm((actual) => ({ ...actual, tipo_descuento: tipo, periodos: tipo === "monto" ? "1" : actual.periodos }));
                }}
              >
                <option value="porcentaje">Porcentaje</option>
                <option value="monto">Monto fijo</option>
              </Select>
            </Field>
            <Field
              label={esPorcentaje ? "Descuento (%)" : "Descuento ($)"}
              htmlFor="promo-valor"
              help={esPorcentaje ? "Un número de 1 a 99." : undefined}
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
              label="Cobros que descuenta"
              htmlFor="promo-periodos"
              help={esPorcentaje ? "De 1 a 12." : "Un monto fijo descuenta un solo cobro."}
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
          <Field label="Plan al que aplica" htmlFor="promo-plan">
            <Select id="promo-plan" value={form.plan_id} onChange={(e) => cambiar("plan_id", e.target.value)}>
              <option value="">Cualquier plan de pago</option>
              {planes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                  {p.activo ? "" : " (no se ofrece)"}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Vale desde" htmlFor="promo-desde" help="Vacío = ya.">
              <Input id="promo-desde" type="date" value={form.desde} onChange={(e) => cambiar("desde", e.target.value)} />
            </Field>
            <Field label="Vale hasta" htmlFor="promo-hasta" help="Último día. Vacío = sin fecha final.">
              <Input id="promo-hasta" type="date" value={form.hasta} min={form.desde || undefined} onChange={(e) => cambiar("hasta", e.target.value)} />
            </Field>
            <Field label="Tope de canjes" htmlFor="promo-max" help="Vacío = sin tope.">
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
            label="Aplicar esta promoción (si la pausas, su código no funciona)"
            checked={form.activa}
            onCheckedChange={(v) => cambiar("activa", v)}
          />

          <FormFeedback error={status.error} />

          <div className="mt-2 flex justify-end gap-2">
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit" variant="accent" disabled={status.loading}>
              {status.loading ? "Guardando…" : "Guardar promoción"}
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
        if (!v) router.replace("/suscripciones/planes/promociones", { scroll: false });
      }}
    />
  );
}
