"use client";

import { useRef, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormFeedback } from "@/components/ui/form-feedback";
import { Input } from "@/components/ui/input";
import { InputNumero } from "@/components/ui/input-numero";
import { Select } from "@/components/ui/select";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { formatMoney } from "@/lib/format";
import {
  cuerpoDeVenta,
  falta,
  METODOS_DE_MOSTRADOR,
  subtotalDe,
  type ClienteDeVenta,
  type LineaDeVenta,
  type VarianteVendible,
} from "@/lib/pedido-de-mostrador";
import { toast } from "@/lib/toast-store";

type Respuesta = { id?: string; public_order_number?: string; error?: string; code?: string };

/**
 * «Nuevo pedido» de mostrador (HU-MOS-01): la venta presencial a mano. Elige productos y cantidades,
 * un descuento opcional, cómo paga y a quién (sin datos o un cliente nuevo). Los precios y el total
 * los calcula el servidor; el pedido queda abierto con el pago pendiente y se cobra después.
 * La clave de idempotencia se genera una vez por intento de venta, no en cada clic.
 */
export function NuevoPedido({ catalogo, moneda, alCerrar }: { catalogo: VarianteVendible[]; moneda: string; alCerrar: string }) {
  const router = useRouter();
  const clave = useRef<string>(crypto.randomUUID());
  const [lineas, setLineas] = useState<LineaDeVenta[]>([]);
  const [agregar, setAgregar] = useState("");
  const [descuento, setDescuento] = useState(0);
  const [metodo, setMetodo] = useState<string>(METODOS_DE_MOSTRADOR[0].valor);
  const [cliente, setCliente] = useState<ClienteDeVenta>({ modo: "generico", nombre: "", telefono: "", correo: "" });
  const [estado, setEstado] = useState<{ enviando?: boolean; error?: string; sinStock?: boolean }>({});

  const subtotal = subtotalDe(lineas, catalogo);
  const total = Math.max(0, subtotal - descuento);
  const pendiente = falta(lineas, descuento, subtotal, cliente);
  const cerrar = () => router.replace(alCerrar, { scroll: false });
  const disponibles = catalogo.filter((v) => !lineas.some((l) => l.variantId === v.variantId));

  function anadir(variantId: string) {
    if (!variantId) return;
    setLineas((ls) => [...ls, { variantId, cantidad: 1 }]);
    setAgregar("");
  }

  async function vender(venderSinStock: boolean) {
    setEstado({ enviando: true });
    const res = await fetch("/api/pack/commerce/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": clave.current },
      body: JSON.stringify(cuerpoDeVenta({ lineas, descuento, metodo, cliente, venderSinStock })),
    });
    const json = (await res.json().catch(() => ({}))) as Respuesta;
    if (!res.ok) {
      if (json.code === "sin_stock") {
        // Con otro contenido la misma clave daría 409: un reintento «vendiendo igual» lleva clave nueva.
        clave.current = crypto.randomUUID();
        setEstado({ sinStock: true, error: "No hay stock suficiente de algún producto." });
        return;
      }
      setEstado({ error: json.error ?? "No se pudo crear el pedido. Vuelve a intentarlo." });
      return;
    }
    toast.success(`Pedido ${json.public_order_number ?? ""} creado. Falta registrar el pago.`);
    clave.current = crypto.randomUUID();
    router.replace(json.id ? `/comercio/pedidos?pedido=${encodeURIComponent(json.id)}` : alCerrar, { scroll: false });
    router.refresh();
  }

  function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendiente) {
      setEstado({ error: pendiente });
      return;
    }
    void vender(false);
  }

  return (
    <Sheet open onOpenChange={(abierto) => !abierto && cerrar()}>
      <SheetContent
        title="Nuevo pedido"
        description="Una venta en el mostrador. El pedido queda abierto y el stock baja al crearlo."
        footer={
          <>
            <Button type="button" variant="outline" onClick={cerrar}>
              Cancelar
            </Button>
            <Button type="submit" form="nuevo-pedido" variant="accent" loading={estado.enviando} disabled={Boolean(pendiente)}>
              Crear pedido
            </Button>
          </>
        }
        className="sm:max-w-lg"
      >
        <form id="nuevo-pedido" onSubmit={enviar} className="flex flex-col gap-5">
          <section className="flex flex-col gap-2" aria-labelledby="np-productos">
            <h3 id="np-productos" className="text-sm font-medium text-headline">
              Productos
            </h3>
            {lineas.length > 0 && (
              <ul className="flex flex-col">
                {lineas.map((l) => {
                  const v = catalogo.find((x) => x.variantId === l.variantId);
                  if (!v) return null;
                  return (
                    <li key={l.variantId} className="flex items-center justify-between gap-3 border-t border-border-soft py-2 text-sm">
                      <span className="flex min-w-0 flex-col">
                        <span className="text-body">{v.nombre}</span>
                        <span className="text-xs text-text-soft">
                          {formatMoney(v.precio, moneda)} · {v.stock > 0 ? `${v.stock} en stock` : "Sin stock"}
                        </span>
                      </span>
                      <span className="flex items-center gap-2">
                        <InputNumero
                          aria-label={`Cantidad de ${v.nombre}`}
                          className="w-20"
                          value={l.cantidad}
                          min={1}
                          onValueChange={(n) => setLineas((ls) => ls.map((x) => (x.variantId === l.variantId ? { ...x, cantidad: n } : x)))}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={`Quitar ${v.nombre}`}
                          onClick={() => setLineas((ls) => ls.filter((x) => x.variantId !== l.variantId))}
                        >
                          <Trash2 aria-hidden className="h-4 w-4" />
                        </Button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            <Field label="Agregar un producto" htmlFor="np-agregar">
              <Select id="np-agregar" value={agregar} onChange={(e) => anadir(e.target.value)}>
                <option value="">{disponibles.length ? "Elige un producto…" : "No hay más productos"}</option>
                {disponibles.map((v) => (
                  <option key={v.variantId} value={v.variantId}>
                    {v.nombre} — {formatMoney(v.precio, moneda)}
                  </option>
                ))}
              </Select>
            </Field>
          </section>

          <Field label="Descuento del pedido" htmlFor="np-descuento" help="Opcional. No puede superar el subtotal.">
            <InputNumero id="np-descuento" value={descuento} onValueChange={setDescuento} min={0} decimal={moneda !== "COP"} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Cómo paga" htmlFor="np-metodo">
              <Select id="np-metodo" value={metodo} onChange={(e) => setMetodo(e.target.value)}>
                {METODOS_DE_MOSTRADOR.map((m) => (
                  <option key={m.valor} value={m.valor}>
                    {m.etiqueta}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Cliente" htmlFor="np-cliente">
              <Select
                id="np-cliente"
                value={cliente.modo}
                onChange={(e) => setCliente((c) => ({ ...c, modo: e.target.value === "nuevo" ? "nuevo" : "generico" }))}
              >
                <option value="generico">Mostrador / sin datos</option>
                <option value="nuevo">Cliente nuevo</option>
              </Select>
            </Field>
          </div>

          {cliente.modo === "nuevo" && (
            <div className="flex flex-col gap-4">
              <Field label="Nombre" htmlFor="np-nombre" required>
                <Input id="np-nombre" value={cliente.nombre} maxLength={120} onChange={(e) => setCliente((c) => ({ ...c, nombre: e.target.value }))} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Teléfono" htmlFor="np-tel" help="Teléfono o correo.">
                  <Input id="np-tel" type="tel" inputMode="tel" value={cliente.telefono} maxLength={40} onChange={(e) => setCliente((c) => ({ ...c, telefono: e.target.value }))} />
                </Field>
                <Field label="Correo" htmlFor="np-correo">
                  <Input id="np-correo" type="email" value={cliente.correo} maxLength={254} onChange={(e) => setCliente((c) => ({ ...c, correo: e.target.value }))} />
                </Field>
              </div>
              <p className="text-xs text-text-soft">Si ya existe un cliente con ese contacto, se usa ese.</p>
            </div>
          )}

          <dl className="flex flex-col gap-1 rounded-md border border-border-soft p-3 text-sm" aria-live="polite">
            <div className="flex justify-between">
              <dt className="text-text-soft">Subtotal</dt>
              <dd className="tabular-nums text-body">{formatMoney(subtotal, moneda)}</dd>
            </div>
            {descuento > 0 && (
              <div className="flex justify-between">
                <dt className="text-text-soft">Descuento</dt>
                <dd className="tabular-nums text-body">−{formatMoney(descuento, moneda)}</dd>
              </div>
            )}
            <div className="flex justify-between font-medium">
              <dt className="text-headline">Total</dt>
              <dd className="tabular-nums text-headline">{formatMoney(total, moneda)}</dd>
            </div>
          </dl>

          {estado.sinStock && (
            <div className="flex flex-col gap-2 rounded-md border border-border p-3 text-sm">
              <p className="text-body">
                Si el negocio permite vender sin stock, puedes vender igual: el stock queda en 0, nunca en negativo. Si no lo permite, el pedido se rechaza.
              </p>
              <Button type="button" variant="outline" size="sm" className="self-start" loading={estado.enviando} onClick={() => void vender(true)}>
                Vender igual
              </Button>
            </div>
          )}
          <FormFeedback error={estado.error} />
        </form>
      </SheetContent>
    </Sheet>
  );
}
