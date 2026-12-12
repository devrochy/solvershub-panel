/**
 * «Nuevo pedido» de mostrador (HU-MOS-01): la venta presencial. El servidor calcula precios y totales
 * desde el catálogo; aquí solo se arma el cuerpo y se estima el total para mostrarlo.
 */

export type VarianteVendible = { variantId: string; nombre: string; precio: number; stock: number };
export type LineaDeVenta = { variantId: string; cantidad: number };
export type ClienteDeVenta = { modo: "generico" | "nuevo"; nombre: string; telefono: string; correo: string };

export const METODOS_DE_MOSTRADOR = [
  { valor: "efectivo", etiqueta: "Efectivo" },
  { valor: "datafono", etiqueta: "Datáfono" },
  { valor: "transferencia", etiqueta: "Transferencia" },
] as const;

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
  if (lineas.length === 0) return "Agrega al menos un producto.";
  if (lineas.some((l) => !Number.isInteger(l.cantidad) || l.cantidad < 1)) return "Las cantidades tienen que ser de 1 en adelante.";
  if (descuento < 0) return "El descuento no puede ser negativo.";
  if (descuento > subtotal) return "El descuento no puede superar el subtotal.";
  if (cliente.modo === "nuevo") {
    if (!cliente.nombre.trim()) return "Escribe el nombre del cliente.";
    if (!cliente.telefono.trim() && !cliente.correo.trim()) return "Escribe un teléfono o un correo del cliente.";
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
