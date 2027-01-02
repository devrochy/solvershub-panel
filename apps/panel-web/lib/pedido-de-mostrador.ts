import { localizedList, t } from "@/lib/i18n";

/**
 * «Nuevo pedido» de mostrador (HU-MOS-01): la venta presencial. El servidor calcula precios y totales
 * desde el catálogo; aquí solo se arma el cuerpo y se estima el total para mostrarlo.
 */

export type VarianteVendible = { variantId: string; nombre: string; precio: number; stock: number };
export type LineaDeVenta = { variantId: string; cantidad: number };
export type ClienteDeVenta = { modo: "generico" | "nuevo"; nombre: string; telefono: string; correo: string };

export const METODOS_DE_MOSTRADOR = localizedList(() => [
  { valor: "efectivo", etiqueta: t("Cash") },
  { valor: "datafono", etiqueta: t("Card terminal") },
  { valor: "transferencia", etiqueta: t("Bank transfer") },
] as const);

/** Una opción por variante activa: «Camisa · M». */
export function variantesVendibles(
  productos: { name: string; variants: { id?: string; attributes: Record<string, unknown>; price: number; stock: number; active: boolean }[] }[],
  nombreDeVariante: (a: Record<string, unknown>) => string,
): VarianteVendible[] {
  const filas: VarianteVendible[] = [];
  for (const p of productos) {
    const unica = p.variants.filter((v) => v.active).length === 1;
    for (const v of p.variants) {
      if (!v.active || !v.id) continue;
      filas.push({ variantId: v.id, nombre: unica ? p.name : `${p.name} · ${nombreDeVariante(v.attributes)}`, precio: v.price, stock: v.stock });
    }
  }
  return filas.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

export function subtotalDe(lineas: LineaDeVenta[], catalogo: VarianteVendible[]): number {
  return lineas.reduce((suma, l) => suma + (catalogo.find((v) => v.variantId === l.variantId)?.precio ?? 0) * l.cantidad, 0);
}

/** Lo que falta para poder vender, en palabras; `null` si está lista. */
export function falta(lineas: LineaDeVenta[], descuento: number, subtotal: number, cliente: ClienteDeVenta): string | null {
  if (lineas.length === 0) return t("Add at least one product.");
  if (lineas.some((l) => !Number.isInteger(l.cantidad) || l.cantidad < 1)) return t("Quantities must be 1 or more.");
  if (descuento < 0) return t("The discount can't be negative.");
  if (descuento > subtotal) return t("The discount can't exceed the subtotal.");
  if (cliente.modo === "nuevo") {
    if (!cliente.nombre.trim()) return t("Enter the customer's name.");
    if (!cliente.telefono.trim() && !cliente.correo.trim()) return t("Enter a phone or email for the customer.");
  }
  return null;
}

/** Cuerpo de `POST /pack/commerce/orders`; mismas variantes repetidas se suman en el servidor. */
export function cuerpoDeVenta(args: {
  lineas: LineaDeVenta[];
  descuento: number;
  metodo: string;
  cliente: ClienteDeVenta;
  venderSinStock: boolean;
}) {
  const { lineas, descuento, metodo, cliente, venderSinStock } = args;
  return {
    items: lineas.map((l) => ({ variant_id: l.variantId, quantity: l.cantidad })),
    payment_method: metodo,
    discount: String(Math.max(0, descuento)),
    ...(cliente.modo === "nuevo"
      ? {
          customer: {
            name: cliente.nombre.trim(),
            ...(cliente.telefono.trim() ? { phone: cliente.telefono.trim() } : {}),
            ...(cliente.correo.trim() ? { email: cliente.correo.trim() } : {}),
          },
        }
      : {}),
    ...(venderSinStock ? { sell_without_stock: true } : {}),
  };
}
