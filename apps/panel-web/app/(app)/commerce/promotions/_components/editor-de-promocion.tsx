"use client";

import { useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { InputNumero } from "@/components/ui/input-numero";
import { RadioGroup } from "@/components/ui/radio-group";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { diaLargo } from "@/lib/calendario/formulario";
import { formatMoney } from "@/lib/format";
import { promoEnPalabras, type NombresDeVentas } from "@/lib/ventas";
import { cn } from "@/lib/utils";
import { localizedList, t as texto, tr } from "@/lib/i18n";

export type Option = { id: string; name: string };

export type Promotion = {
  id: string;
  type: string;
  rules: Record<string, unknown>;
  active: boolean;
  valid_from: string | null;
  valid_to: string | null;
  category_id: string | null;
  product_id: string | null;
  ally_id?: string | null;
  include_child_categories: boolean;
  eligible_segments: string[] | null;
};

const TIPOS = localizedList(() => [
  { value: "temporada", label: texto("Discount"), description: texto("A percentage off whatever you choose, for a few days or always.") },
  { value: "volumen", label: texto("Buy more, pay less"), description: texto("A bigger discount the more units they buy.") },
  { value: "campaña", label: texto("Welcome or campaign"), description: texto("A discount each customer can use once.") },
]);

const SEGMENTOS = localizedList(() => [
  { value: "nuevo", label: texto("New||nuevos") },
  { value: "ocasional", label: texto("Occasional") },
  { value: "frecuente", label: texto("Frequent") },
  { value: "fiel", label: texto("Loyal") },
  { value: "inactivo", label: texto("Inactive||inactivos") },
]);

type Escalon = { min: number; premio: "descuento" | "regalo"; pct: number; sku: string };

const dosCifras = (n: number) => String(n).padStart(2, "0");
const isoDia = (d: Date) => `${d.getFullYear()}-${dosCifras(d.getMonth() + 1)}-${dosCifras(d.getDate())}`;
/** El día guardado, leído como el formulario lo escribe (`2026-11-20T00:00` es el 20). */
const diaDe = (valor: string | null | undefined) => (valor ? valor.slice(0, 10) : "");

function atajosDeFechas(): { label: string; desde: string; hasta: string }[] {
  const hoy = new Date();
  const finDeMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
  const viernes = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + ((5 - hoy.getDay() + 7) % 7));
  const domingo = new Date(viernes.getFullYear(), viernes.getMonth(), viernes.getDate() + 2);
  const en30 = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 30);
  return [
    { label: texto("This weekend"), desde: isoDia(viernes), hasta: isoDia(domingo) },
    { label: texto("The rest of the month"), desde: isoDia(hoy), hasta: isoDia(finDeMes) },
    { label: texto("The next 30 days"), desde: isoDia(hoy), hasta: isoDia(en30) },
  ];
}

function escalonesIniciales(reglas: Record<string, unknown>): Escalon[] {
  const tiers = Array.isArray(reglas.tiers) ? (reglas.tiers as Record<string, unknown>[]) : [];
  if (tiers.length === 0) return [{ min: 3, premio: "descuento", pct: 10, sku: "" }];
  return tiers.map((t) => ({
    min: Number(t.min ?? 1),
    premio: t.discount_pct ? "descuento" : "regalo",
    pct: Number(t.discount_pct ?? 10),
    sku: String(t.free_item_sku ?? ""),
  }));
}

/**
 * Crear o editar una promoción en un cajón (VEN-12): primero qué tipo, luego un solo porcentaje,
 * cuándo, en qué productos y para quién, con la frase de cómo la ofrecerá el asistente. Las fechas
 * son días (de 00:00 a 23:59), con el mismo formato que antes en la API.
 */
export function EditorDePromocion({
  promocion,
  categorias,
  productos,
  aliados = null,
  nombres,
  alCerrar,
}: {
  promocion?: Promotion;
  categorias: Option[];
  productos: Option[];
  /** HU-CRM-03: `null` = aliados apagados; la promoción se guarda sin tocar su aliado. */
  aliados?: Option[] | null;
  nombres: NombresDeVentas;
  alCerrar: string;
}) {
  const router = useRouter();
  const reglas = (promocion?.rules ?? {}) as Record<string, unknown>;
  const [tipo, setTipo] = useState(promocion?.type ?? "temporada");
  const [nombre, setNombre] = useState(String(reglas.label ?? ""));
  const [pct, setPct] = useState(Number(reglas.discount_pct ?? 10));
  const [unaVez, setUnaVez] = useState(promocion ? Boolean(reglas.once_per_customer) : true);
  const [escalones, setEscalones] = useState<Escalon[]>(() => escalonesIniciales(reglas));
  const [conFechas, setConFechas] = useState(Boolean(promocion?.valid_from || promocion?.valid_to));
  const [desde, setDesde] = useState(diaDe(promocion?.valid_from));
  const [hasta, setHasta] = useState(diaDe(promocion?.valid_to));
  const [alcance, setAlcance] = useState<"todo" | "categoria" | "producto">(
    promocion?.product_id ? "producto" : promocion?.category_id ? "categoria" : "todo",
  );
  const [categoria, setCategoria] = useState(promocion?.category_id ?? "");
  const [producto, setProducto] = useState(promocion?.product_id ?? "");
  const [aliado, setAliado] = useState(promocion?.ally_id ?? "");
  const [subcategorias, setSubcategorias] = useState(promocion?.include_child_categories ?? true);
  const [segmentos, setSegmentos] = useState<string[]>(promocion?.eligible_segments ?? []);
  const [activa, setActiva] = useState(promocion?.active ?? true);
  const [estado, setEstado] = useState<{ guardando?: boolean; error?: string }>({});

  const cerrar = () => router.replace(alCerrar, { scroll: false });

  function armarReglas(): Record<string, unknown> {
    const r: Record<string, unknown> = { label: nombre.trim() };
    if (tipo === "volumen") {
      const ordenados = [...escalones].sort((a, b) => a.min - b.min);
      r.tiers = ordenados.map((e, i) => ({
        min: e.min,
        // El escalón llega hasta antes del siguiente: «3 a 5» y «6 o más».
        ...(ordenados[i + 1] ? { max: ordenados[i + 1].min - 1 } : {}),
        ...(e.premio === "descuento" ? { discount_pct: e.pct } : { free_item_sku: e.sku.trim() }),
      }));
    } else {
      r.discount_pct = pct;
      if (tipo === "campaña") r.once_per_customer = unaVez;
    }
    return r;
  }

  const borrador = {
    type: tipo,
    rules: armarReglas(),
    active: activa,
    valid_from: conFechas && desde ? `${desde}T00:00` : null,
    valid_to: conFechas && hasta ? `${hasta}T23:59` : null,
    category_id: alcance === "categoria" ? categoria || null : null,
    product_id: alcance === "producto" ? producto || null : null,
    ally_id: aliados ? aliado || null : (promocion?.ally_id ?? null),
    include_child_categories: subcategorias,
    eligible_segments: segmentos.length ? segmentos : null,
  };

  function error(): string | null {
    if (!nombre.trim()) return texto("Write a name for the promotion.");
    if (tipo !== "volumen" && (pct < 1 || pct > 100)) return texto("The discount goes from 1 to 100%.");
    if (tipo === "volumen") {
      if (escalones.length === 0) return texto("Add at least one tier.");
      if (escalones.some((e) => e.premio === "regalo" && !e.sku.trim())) return texto("Write the gift product's code.");
      if (new Set(escalones.map((e) => e.min)).size !== escalones.length) return texto("Two tiers start at the same quantity.");
    }
    if (conFechas && !desde && !hasta) return texto("Choose at least one date, or check “Always”.");
    if (conFechas && desde && hasta && hasta < desde) return texto("The end date is before the start date.");
    if (alcance === "categoria" && !categoria) return texto("Choose the category.");
    if (alcance === "producto" && !producto) return texto("Choose the product.");
    return null;
  }

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problema = error();
    if (problema) {
      setEstado({ error: problema });
      return;
    }
    setEstado({ guardando: true });
    const res = await fetch("/api/pack/commerce/promotions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        promotion_id: promocion?.id ?? null,
        ...borrador,
        ...(aliados ? {} : { ally_id: undefined }),
      }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setEstado({ error: json.error ?? texto("Couldn't save the promotion.") });
      return;
    }
    setEstado({});
    cerrar();
    router.refresh();
  }

  const frase = promoEnPalabras(borrador, nombres);
  const ejemplo = tipo !== "volumen" && pct > 0 && pct <= 100 ? texto("A {money} product comes to {money2}.", { money: formatMoney(100_000), money2: formatMoney(100_000 * (1 - pct / 100)) }) : "";

  return (
    <Sheet open onOpenChange={(abierto) => !abierto && cerrar()}>
      <SheetContent
        title={promocion ? String(reglas.label ?? texto("Promotion")) : texto("New promotion")}
        description={texto("The assistant offers it when it applies. If several apply, it uses the one with the biggest benefit.")}
        footer={
          <>
            <Button type="button" variant="outline" onClick={cerrar}>
              {texto("Cancel")}
            </Button>
            <Button type="submit" form="editor-promocion" variant="accent" loading={estado.guardando}>
              {promocion ? texto("Save promotion") : texto("Create promotion")}
            </Button>
          </>
        }
        className="sm:max-w-xl"
      >
        <form id="editor-promocion" onSubmit={guardar} className="flex flex-col gap-6">
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-medium text-headline">{texto("What do you want to offer?")}</h3>
            <RadioGroup label={texto("Promotion type")} name="pr-tipo" options={TIPOS} value={tipo} onValueChange={setTipo} />
          </section>

          <Field label={texto("Name")} htmlFor="pr-nombre" required help={texto("This is how you'll see it in the panel; the assistant can mention it.")}>
            <Input id="pr-nombre" value={nombre} maxLength={120} onChange={(e) => setNombre(e.target.value)} placeholder={texto("Tax-free day")} />
          </Field>

          {tipo === "volumen" ? (
            <section className="flex flex-col gap-3" aria-labelledby="pr-escalones">
              <h3 id="pr-escalones" className="text-sm font-medium text-headline">
                {texto("Based on how many units they buy")}
              </h3>
              {escalones.map((e, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2 text-sm text-body">
                  <span>{texto("From")}</span>
                  <InputNumero
                    aria-label={texto("Tier {i}: from how many units", { i: i + 1 })}
                    className="w-20"
                    min={1}
                    value={e.min}
                    onValueChange={(min) => setEscalones((xs) => xs.map((x, j) => (j === i ? { ...x, min } : x)))}
                  />
                  <span>{texto("units:")}</span>
                  <Select
                    aria-label={texto("Tier {i}: what they get", { i: i + 1 })}
                    className="w-36"
                    value={e.premio}
                    onChange={(ev) => setEscalones((xs) => xs.map((x, j) => (j === i ? { ...x, premio: ev.target.value as Escalon["premio"] } : x)))}
                  >
                    <option value="descuento">{texto("a discount")}</option>
                    <option value="regalo">{texto("a gift")}</option>
                  </Select>
                  {e.premio === "descuento" ? (
                    <>
                      <InputNumero
                        aria-label={texto("Tier {i}: discount percentage", { i: i + 1 })}
                        className="w-20"
                        min={1}
                        max={100}
                        value={e.pct}
                        onValueChange={(v) => setEscalones((xs) => xs.map((x, j) => (j === i ? { ...x, pct: v } : x)))}
                      />
                      <span>%</span>
                    </>
                  ) : (
                    <Input
                      aria-label={texto("Tier {i}: gift product code", { i: i + 1 })}
                      className="w-40"
                      placeholder={texto("Code (SKU)")}
                      value={e.sku}
                      onChange={(ev) => setEscalones((xs) => xs.map((x, j) => (j === i ? { ...x, sku: ev.target.value } : x)))}
                    />
                  )}
                  {escalones.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={texto("Remove tier {i}", { i: i + 1 })}
                      onClick={() => setEscalones((xs) => xs.filter((_, j) => j !== i))}
                    >
                      <X className="h-4 w-4" aria-hidden />
                    </Button>
                  )}
                </div>
              ))}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="self-start"
                onClick={() => setEscalones((xs) => [...xs, { min: (xs.at(-1)?.min ?? 2) + 3, premio: "descuento", pct: (xs.at(-1)?.pct ?? 10) + 5, sku: "" }])}
              >
                <Plus className="h-4 w-4" aria-hidden /> {texto("Another tier")}
              </Button>
            </section>
          ) : (
            <div className="flex flex-col gap-3">
              <Field label={texto("Discount")} htmlFor="pr-pct" help={ejemplo || undefined}>
                <div className="flex items-center gap-2">
                  <InputNumero id="pr-pct" className="w-24" min={1} max={100} value={pct} onValueChange={setPct} />
                  <span className="text-sm text-body">%</span>
                </div>
              </Field>
              {tipo === "campaña" && (
                <label className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-body">{texto("Only once per customer")}</span>
                  <Switch checked={unaVez} onCheckedChange={setUnaVez} aria-label={texto("Only once per customer")} />
                </label>
              )}
            </div>
          )}

          <section className="flex flex-col gap-3" aria-labelledby="pr-cuando">
            <h3 id="pr-cuando" className="text-sm font-medium text-headline">
              {texto("When?")}
            </h3>
            <SegmentedControl
              label={texto("When it applies")}
              value={conFechas ? "fechas" : "siempre"}
              onChange={(v) => setConFechas(v === "fechas")}
              options={[
                { value: "siempre", label: texto("Always") },
                { value: "fechas", label: texto("Between two dates") },
              ]}
              className="self-start"
            />
            {conFechas && (
              <>
                <div className="flex flex-wrap gap-2">
                  {atajosDeFechas().map((a) => (
                    <Button
                      key={a.label}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setDesde(a.desde);
                        setHasta(a.hasta);
                      }}
                    >
                      {a.label}
                    </Button>
                  ))}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={texto("From")} htmlFor="pr-desde" help={desde ? texto("From {diaLargo}", { diaLargo: diaLargo(desde) }) : texto("With no date, it starts now.")}>
                    <Input id="pr-desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
                  </Field>
                  <Field label={texto("To")} htmlFor="pr-hasta" help={hasta ? texto("Until {diaLargo}, at midnight", { diaLargo: diaLargo(hasta) }) : texto("With no date, it never ends.")}>
                    <Input id="pr-hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
                  </Field>
                </div>
              </>
            )}
          </section>

          <section className="flex flex-col gap-3" aria-labelledby="pr-que">
            <h3 id="pr-que" className="text-sm font-medium text-headline">
              {texto("On which products?")}
            </h3>
            <SegmentedControl
              label={texto("On which products")}
              value={alcance}
              onChange={(v) => setAlcance(v as typeof alcance)}
              options={[
                { value: "todo", label: texto("The whole store") },
                { value: "categoria", label: texto("A category") },
                { value: "producto", label: texto("A product") },
              ]}
              className="max-sm:w-full"
            />
            {alcance === "categoria" && (
              <>
                <Select aria-label={texto("Category")} value={categoria} onChange={(e) => setCategoria(e.target.value)}>
                  <option value="">{texto("Choose a category")}</option>
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <label className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-body">{texto("Also in its subcategories")}</span>
                  <Switch checked={subcategorias} onCheckedChange={setSubcategorias} aria-label={texto("Also in its subcategories")} />
                </label>
              </>
            )}
            {alcance === "producto" && (
              <Select aria-label={texto("Product")} value={producto} onChange={(e) => setProducto(e.target.value)}>
                <option value="">{texto("Choose a product")}</option>
                {productos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            )}
            {aliados && aliados.length > 0 && (
              <Field label={texto("Only a partner's products")} htmlFor="pr-aliado" help={texto("Applies only if the whole cart is from that partner.")}>
                <Select id="pr-aliado" value={aliado} onChange={(e) => setAliado(e.target.value)}>
                  <option value="">{texto("From anyone")}</option>
                  {aliados.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </section>

          <section className="flex flex-col gap-3" aria-labelledby="pr-quien">
            <h3 id="pr-quien" className="text-sm font-medium text-headline">
              {texto("For whom?")}
            </h3>
            <div className="flex flex-wrap gap-2" role="group" aria-label={texto("Customers who get it")}>
              {SEGMENTOS.map((s) => {
                const elegido = segmentos.includes(s.value);
                return (
                  <Button
                    key={s.value}
                    type="button"
                    size="sm"
                    variant={elegido ? "accent" : "outline"}
                    aria-pressed={elegido}
                    onClick={() => setSegmentos((xs) => (elegido ? xs.filter((x) => x !== s.value) : [...xs, s.value]))}
                  >
                    {s.label}
                  </Button>
                );
              })}
            </div>
            <p className={cn("text-xs", segmentos.length ? "rounded-md bg-status-warning-bg px-3 py-2 text-sm text-status-warning-fg" : "text-text-soft")}>
              {segmentos.length
                ? texto("Only for those classifications; it also reaches whoever joins them later.")
                : texto("With none selected, it's for all customers.")}
            </p>
          </section>

          <label className="flex items-center justify-between gap-3 text-sm">
            <span className="text-body">{texto("On")}</span>
            <Switch checked={activa} onCheckedChange={setActiva} aria-label={texto("Promotion on")} />
          </label>

          <p className="rounded-md bg-surface-raised px-3 py-2.5 text-sm text-body">
            {!activa ? tr("The assistant will offer: <0>{frase}</0> (once you turn it on).", { frase }, [(dentro) => <span className="font-medium text-headline">{dentro}</span>]) : tr("The assistant will offer: <0>{frase}</0>.", { frase }, [(dentro) => <span className="font-medium text-headline">{dentro}</span>])}
          </p>

          <FormFeedback error={estado.error} />
        </form>
      </SheetContent>
    </Sheet>
  );
}

/** Enciende o apaga una promoción desde su fila. */
export function InterruptorDePromocion({ id, nombre, activa }: { id: string; nombre: string; activa: boolean }) {
  const router = useRouter();
  const [valor, setValor] = useState(activa);
  const [cargando, setCargando] = useState(false);

  async function alternar(siguiente: boolean) {
    setValor(siguiente);
    setCargando(true);
    const res = await fetch(`/api/pack/commerce/promotions/${encodeURIComponent(id)}/toggle`, { method: "POST" }).catch(() => null);
    setCargando(false);
    if (!res?.ok) setValor(!siguiente);
    router.refresh();
  }

  return (
    <Switch
      checked={valor}
      onCheckedChange={(v) => void alternar(v)}
      disabled={cargando}
      aria-label={valor ? texto("Turn off {nombre}", { nombre }) : texto("Turn on {nombre}", { nombre })}
    />
  );
}
