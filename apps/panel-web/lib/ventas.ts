/**
 * Ventas en palabras (rediseño A): pedidos, productos, promociones y categorías como los diría el
 * dueño («Hoy, 5:30 p. m.», «3 variantes · 15 en stock», «19 % en Ropa · del 20 al 21 de nov.»).
 * Lógica pura: las páginas solo pintan lo que devuelve.
 */

import { pct as signoPct } from "@/lib/i18n";
import { diaEnZona, ZONA_POR_DEFECTO } from "@/lib/fechas";
import { formatNumber } from "@/lib/format";
import { joinList, localeTag, localized, localizedList, t as i18nT } from "@/lib/i18n";
import { mesCorto } from "@/lib/i18n/meses";

export type TonoVenta = "neutral" | "info" | "success" | "warning" | "danger";
export type Etiqueta = { label: string; tono: TonoVenta };

// ------------------------------------------------------------------ fechas

export const HORA = localized(() => new Intl.DateTimeFormat(localeTag(), {
  hour: "numeric",
  minute: "2-digit",
  timeZone: ZONA_POR_DEFECTO,
}));

const inicioDelDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** «7 nov.», con el año solo si no es el de `ahora`. */
function diaCorto(fecha: Date, ahora: Date): string {
  const base = i18nT("{mes} {dia}", { mes: mesCorto(fecha.getMonth()), dia: fecha.getDate() });
  return fecha.getFullYear() === ahora.getFullYear() ? base : i18nT("{base}, {anio}", { base, anio: fecha.getFullYear() });
}

/** Cuándo pasó algo (VEN-05): «Hoy, 5:30 p. m.», «Ayer, 3:30 p. m.», «7 nov.». */
export function cuandoFue(valor: string | Date | null | undefined, ahora: Date = new Date()): string {
  if (!valor) return i18nT("No date");
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return i18nT("No date");
  // El servidor corre en UTC: el día se saca en la zona del negocio, como la hora.
  const [dia, hoy] = [diaEnZona(fecha), diaEnZona(ahora)];
  const dias = Math.round((hoy.getTime() - dia.getTime()) / 86_400_000);
  if (dias === 0) return i18nT("Today, {fecha}", { fecha: HORA.format(fecha) });
  if (dias === 1) return i18nT("Yesterday, {fecha}", { fecha: HORA.format(fecha) });
  return diaCorto(dia, hoy);
}

/**
 * Día guardado de una promoción. Se lee la fecha tal como viene (`2026-11-20T00:00:00Z` es el 20),
 * igual que el formulario la escribe: así la lista y el editor dicen el mismo día.
 */
export function diaGuardado(valor: string | null | undefined): Date | null {
  const m = valor ? /^(\d{4})-(\d{2})-(\d{2})/.exec(valor) : null;
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

// ------------------------------------------------------------------ pedidos

/** Estado del pedido en palabras (VEN-03). `abierto` es lo que falta despachar. */
export const ESTADO_DE_PEDIDO: Record<string, Etiqueta> = localized(() => ({
  abierto: { label: i18nT("To ship"), tono: "info" },
  despachado: { label: i18nT("On the way"), tono: "neutral" },
  entregado: { label: i18nT("Delivered"), tono: "success" },
  cancelado: { label: i18nT("Canceled||cancelado"), tono: "neutral" },
  expirado: { label: i18nT("Expired||vencio"), tono: "neutral" },
}));

export function estadoDePedido(estado: string): Etiqueta {
  return ESTADO_DE_PEDIDO[estado] ?? { label: i18nT("No status"), tono: "neutral" };
}

/** El pago se lee por su palabra y su color (VEN-04); lo desconocido no se muestra crudo. */
export function pagoDePedido(estado: string | null | undefined): Etiqueta {
  switch (estado) {
    case "pagado":
      return { label: i18nT("Paid"), tono: "success" };
    case "pendiente":
      return { label: i18nT("Payment pending"), tono: "warning" };
    case "en_revision":
      return { label: i18nT("Payment under review"), tono: "info" };
    case "rechazado":
      return { label: i18nT("Payment rejected"), tono: "danger" };
    case "devuelto":
      return { label: i18nT("Payment refunded"), tono: "neutral" };
    default:
      return { label: i18nT("No payment info"), tono: "neutral" };
  }
}

export type CambioDeEstado = { estado: string; label: string; destructivo?: boolean };

const PASAR_A: Record<string, CambioDeEstado> = localized(() => ({
  abierto: { estado: "abierto", label: i18nT("Move back to To ship") },
  despachado: { estado: "despachado", label: i18nT("Mark as shipped") },
  entregado: { estado: "entregado", label: i18nT("Mark as delivered") },
  cancelado: { estado: "cancelado", label: i18nT("Cancel the order"), destructivo: true },
  expirado: { estado: "expirado", label: i18nT("Mark as expired") },
}));

const SIGUIENTE: Record<string, string> = { abierto: "despachado", despachado: "entregado" };

/** El paso que sigue (el botón principal del pedido); un pedido cerrado no tiene. */
export function siguientePaso(estado: string): CambioDeEstado | null {
  const siguiente = SIGUIENTE[estado];
  return siguiente ? PASAR_A[siguiente] : null;
}

/** Los demás cambios, para «Más acciones»: todo menos el estado actual y el paso siguiente. */
export function otrosCambios(estado: string): CambioDeEstado[] {
  const siguiente = SIGUIENTE[estado];
  return Object.values(PASAR_A).filter((c) => c.estado !== estado && c.estado !== siguiente);
}

const METODO_DE_PAGO: Record<string, string> = localized(() => ({
  efectivo_contraentrega: i18nT("Cash on delivery||efectivo-al-entregar"),
  transferencia: i18nT("Bank transfer"),
  pago_en_linea: i18nT("Online payment"),
  // HU-MOS-01: métodos presenciales del mostrador.
  efectivo: i18nT("Cash"),
  datafono: i18nT("Card terminal"),
}));

const ENTREGA: Record<string, string> = localized(() => ({
  domicilio: i18nT("Home delivery"),
  recoger_en_tienda: i18nT("Store pickup"),
}));

/** «Pago en línea», «Transferencia»; un método que no conocemos, sin nombre técnico. */
export function metodoDePago(metodo: string | null | undefined): string {
  return (metodo && METODO_DE_PAGO[metodo]) || i18nT("Other payment method");
}

/** «A domicilio», «Recoge en la tienda». */
export function formaDeEntrega(metodo: string | null | undefined): string {
  return (metodo && ENTREGA[metodo]) || i18nT("Delivery to be arranged");
}

type Linea = { name: string; quantity: number; unit_price: number };

/** «Jean clásico 30 y 2 más», «2 × Gorra bordada». */
export function productosDelPedido(lineas: readonly Linea[]): string {
  if (lineas.length === 0) return i18nT("No products");
  const [primera] = lineas;
  const nombre = primera.quantity > 1 ? `${primera.quantity} × ${primera.name}` : primera.name;
  return lineas.length === 1 ? nombre : i18nT("{nombre} and {length} more", { nombre, length: lineas.length - 1 });
}

/** Columnas del tablero por etapa (VEN-03, vista «Por etapa»): solo por estado del pedido. */
export const ETAPAS: readonly { estado: string; titulo: string; vacio: string }[] = localizedList(() => [
  { estado: "abierto", titulo: i18nT("To ship"), vacio: i18nT("Nothing to ship.") },
  { estado: "despachado", titulo: i18nT("On the way"), vacio: i18nT("Nothing on the way.") },
  { estado: "entregado", titulo: i18nT("Delivered||entregados"), vacio: i18nT("No deliveries yet.") },
]);

/** Lo vendido en el mes de `ahora`: pedidos pagados que no se cancelaron. */
export function vendidoEnElMes<T extends { total: number; payment_status: string; status: string; created_at?: string | null }>(
  pedidos: readonly T[],
  ahora: Date = new Date(),
): { total: number; pedidos: number } {
  const hoy = diaEnZona(ahora);
  const delMes = pedidos.filter((p) => {
    if (!p.created_at || p.payment_status !== "pagado" || p.status === "cancelado") return false;
    const f = diaEnZona(p.created_at);
    return f.getFullYear() === hoy.getFullYear() && f.getMonth() === hoy.getMonth();
  });
  return { total: delMes.reduce((suma, p) => suma + p.total, 0), pedidos: delMes.length };
}

// ------------------------------------------------------------------ productos

export type Variante = { sku: string; attributes: Record<string, unknown>; price: number; stock: number; active: boolean };

/** Quedan pocas: a partir de aquí se avisa en ámbar. */
export const POCAS_UNIDADES = 3;

/** «S · Negro»; sin atributos, «Única». */
export function nombreDeVariante(atributos: Record<string, unknown> | null | undefined): string {
  const valores = Object.values(atributos ?? {})
    .filter((v) => typeof v === "string" || typeof v === "number")
    .map((v) => String(v).trim())
    .filter(Boolean);
  return valores.length ? valores.join(" · ") : i18nT("Single");
}

/**
 * El inventario de un producto en palabras (VEN-06): «3 variantes · 15 en stock» y, si hace falta,
 * un aviso («1 variante agotada», «Quedan 3», «Agotado»). Las variantes apagadas no cuentan.
 */
export function inventarioEnPalabras(variantes: readonly Pick<Variante, "stock" | "active">[]): { texto: string; aviso: Etiqueta | null } {
  const activas = variantes.filter((v) => v.active);
  if (activas.length === 0) return { texto: i18nT("No variants for sale"), aviso: { label: i18nT("Not offered"), tono: "neutral" } };
  const stock = activas.reduce((suma, v) => suma + Math.max(0, v.stock), 0);
  const texto = activas.length === 1 ? i18nT("{number} in stock", { number: formatNumber(stock) }) : i18nT("{length} variants · {number} in stock", { length: activas.length, number: formatNumber(stock) });
  if (stock === 0) return { texto, aviso: { label: i18nT("Out of stock"), tono: "danger" } };
  const agotadas = activas.filter((v) => v.stock <= 0).length;
  if (agotadas > 0) {
    return { texto, aviso: { label: agotadas === 1 ? i18nT("1 variant out of stock") : i18nT("{agotadas} variants out of stock", { agotadas }), tono: "warning" } };
  }
  if (stock <= POCAS_UNIDADES) return { texto, aviso: { label: i18nT("{stock} left", { stock }), tono: "warning" } };
  return { texto, aviso: null };
}

/** Variantes agotadas del catálogo (para el resumen): cuántas y el nombre de la primera. */
export function agotadas(
  productos: readonly { name: string; variants: readonly Pick<Variante, "stock" | "active" | "attributes">[] }[],
): { variantes: number; ejemplo: string | null } {
  let variantes = 0;
  let ejemplo: string | null = null;
  for (const p of productos) {
    for (const v of p.variants) {
      if (!v.active || v.stock > 0) continue;
      variantes += 1;
      if (!ejemplo) {
        const nombre = nombreDeVariante(v.attributes);
        ejemplo = nombre === i18nT("Single") ? p.name : `${p.name} ${nombre}`;
      }
    }
  }
  return { variantes, ejemplo };
}

// ------------------------------------------------------------------ promociones

export type PromoVenta = {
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

const SEGMENTO: Record<string, string> = localized(() => ({
  nuevo: i18nT("new||nuevos"),
  ocasional: i18nT("occasional"),
  frecuente: i18nT("frequent"),
  fiel: i18nT("loyal"),
  inactivo: i18nT("inactive||inactivos"),
}));

const pct = (n: unknown) => `${formatNumber(Number(n))}${signoPct()}`;

type Escalon = { min?: unknown; discount_pct?: unknown; free_item_sku?: unknown };

/** «19 %», «10 % desde 3 unidades, 15 % desde 6», «CAM-01 de regalo desde 4 unidades». */
export function beneficioEnPalabras(reglas: Record<string, unknown>): string {
  const escalones = Array.isArray(reglas.tiers) ? (reglas.tiers as Escalon[]) : [];
  if (escalones.length > 0) {
    return escalones
      .map((t, i) => {
        const premio = t.discount_pct ? pct(t.discount_pct) : i18nT("free {free_item_sku}", { free_item_sku: String(t.free_item_sku ?? i18nT("a product")) });
        return i === 0 ? i18nT("{premio} from {number} units", { premio, number: formatNumber(Number(t.min ?? 1)) }) : i18nT("{premio} from {number}", { premio, number: formatNumber(Number(t.min ?? 1)) });
      })
      .join(", ");
  }
  if (reglas.discount_pct !== undefined && reglas.discount_pct !== null) return pct(reglas.discount_pct);
  return i18nT("No benefit");
}

/** El mayor descuento que puede dar (para ordenar y para la etiqueta de la vitrina). */
export function mayorDescuento(reglas: Record<string, unknown>): number {
  const escalones = Array.isArray(reglas.tiers) ? (reglas.tiers as Escalon[]) : [];
  const valores = escalones.length ? escalones.map((t) => Number(t.discount_pct ?? 0)) : [Number(reglas.discount_pct ?? 0)];
  return Math.max(0, ...valores.filter((n) => Number.isFinite(n)));
}

/** «del 20 al 21 de nov.», «desde el 20 de nov.», «hasta el 21 de nov.» o «siempre». */
export function vigenciaEnPalabras(desde: string | null, hasta: string | null, ahora: Date = new Date()): string {
  const a = diaGuardado(desde);
  const b = diaGuardado(hasta);
  if (!a && !b) return i18nT("always");
  if (a && !b) return i18nT("from {diaCorto}", { diaCorto: diaCorto(a, ahora) });
  if (!a && b) return i18nT("until {diaCorto}", { diaCorto: diaCorto(b, ahora) });
  if (a!.getTime() === b!.getTime()) return i18nT("on {diaCorto}", { diaCorto: diaCorto(a!, ahora) });
  if (a!.getFullYear() === b!.getFullYear() && a!.getMonth() === b!.getMonth()) {
    return i18nT("from {date} to {replace}", { date: a!.getDate(), replace: diaCorto(b!, ahora).replace(/^\d+ /, (d) => `${d}de `) });
  }
  return i18nT("from {diaCorto} to {diaCorto2}", { diaCorto: diaCorto(a!, ahora), diaCorto2: diaCorto(b!, ahora) });
}

/** «para clientes nuevos y frecuentes»; sin segmentos, vacío (todos). */
export function paraQuienEnPalabras(segmentos: readonly string[] | null | undefined): string {
  const nombres = (segmentos ?? []).map((s) => SEGMENTO[s] ?? s);
  if (nombres.length === 0) return "";
  const lista = joinList(nombres);
  return i18nT("for {lista} customers", { lista });
}

export type NombresDeVentas = {
  categorias: ReadonlyMap<string, string>;
  productos: ReadonlyMap<string, string>;
  aliados?: ReadonlyMap<string, string>;
};

/** «en toda la tienda», «en Ropa», «en Camiseta básica», con «de <aliado>» si se limita a uno. */
export function alcanceEnPalabras(p: Pick<PromoVenta, "category_id" | "product_id" | "ally_id">, nombres: NombresDeVentas): string {
  const base = p.product_id
    ? i18nT("on {get}", { get: nombres.productos.get(p.product_id) ?? i18nT("a product that's gone") })
    : p.category_id
      ? i18nT("on {get}", { get: nombres.categorias.get(p.category_id) ?? i18nT("a category that's gone") })
      : i18nT("on the whole store");
  if (!p.ally_id) return base;
  return i18nT("{base}, only on {get}", { base, get: nombres.aliados?.get(p.ally_id) ?? i18nT("a deleted partner") });
}

/** La promoción como frase (VEN-11): «19 % en Ropa · del 20 al 21 de nov. · para clientes nuevos». */
export function promoEnPalabras(p: PromoVenta, nombres: NombresDeVentas, ahora: Date = new Date()): string {
  const para = paraQuienEnPalabras(p.eligible_segments);
  return [`${beneficioEnPalabras(p.rules)} ${alcanceEnPalabras(p, nombres)}`, vigenciaEnPalabras(p.valid_from, p.valid_to, ahora), para]
    .filter(Boolean)
    .join(" · ");
}

/** Un solo estado por promoción: el interruptor ya dice si está encendida. */
export function estadoDePromo(p: Pick<PromoVenta, "active" | "valid_from" | "valid_to">, ahora: Date = new Date()): Etiqueta {
  if (!p.active) return { label: i18nT("Off"), tono: "neutral" };
  const desde = p.valid_from ? new Date(p.valid_from) : null;
  const hasta = p.valid_to ? new Date(p.valid_to) : null;
  if (hasta && hasta.getTime() < ahora.getTime()) return { label: i18nT("Finished||termino"), tono: "neutral" };
  if (desde && desde.getTime() > ahora.getTime()) {
    const dias = Math.round((inicioDelDia(desde) - inicioDelDia(ahora)) / 86_400_000);
    return { label: dias <= 1 ? i18nT("Starts tomorrow") : i18nT("Starts in {dias} days", { dias }), tono: "info" };
  }
  return { label: i18nT("Active"), tono: "success" };
}

function vigente(p: PromoVenta, ahora: Date): boolean {
  return estadoDePromo(p, ahora).tono === "success";
}

/**
 * La promoción que hoy se le ofrece a todos en un producto (la vitrina la muestra): vigente, sin
 * segmentos y que lo alcanza por producto, categoría (con sus subcategorías si así se guardó) o
 * tienda; con aliado, solo si es el del producto. Si hay varias, la de mayor descuento.
 */
export function promoDelProducto<P extends PromoVenta>(
  producto: { id: string; category_id: string | null; ally_id?: string | null },
  promos: readonly P[],
  categorias: readonly { id: string; parent_id: string | null }[],
  ahora: Date = new Date(),
): P | null {
  const padre = new Map(categorias.map((c) => [c.id, c.parent_id]));
  const ancestros = new Set<string>();
  for (let c = producto.category_id ? padre.get(producto.category_id) : null; c && !ancestros.has(c); c = padre.get(c) ?? null) {
    ancestros.add(c);
  }
  const alcanza = (p: P) => {
    if (p.ally_id && p.ally_id !== producto.ally_id) return false;
    if (p.product_id) return p.product_id === producto.id;
    if (p.category_id) return p.category_id === producto.category_id || (p.include_child_categories && ancestros.has(p.category_id));
    return true;
  };
  const candidatas = promos.filter((p) => vigente(p, ahora) && !(p.eligible_segments?.length) && alcanza(p));
  return candidatas.sort((a, b) => mayorDescuento(b.rules) - mayorDescuento(a.rules))[0] ?? null;
}

/** «19 % · Día sin IVA»; con escalones, «Hasta 15 % · Lleva más, paga menos». */
export function etiquetaDePromo(p: PromoVenta): string {
  const nombre = String(p.rules.label ?? "").trim();
  const max = mayorDescuento(p.rules);
  const cuanto = Array.isArray(p.rules.tiers) && p.rules.tiers.length > 1 ? i18nT("Up to {pct}", { pct: pct(max) }) : max > 0 ? pct(max) : i18nT("Gift");
  return nombre ? `${cuanto} · ${nombre}` : cuanto;
}

// ------------------------------------------------------------------ categorías

export type Categoria = { id: string; name: string; parent_id: string | null; sort_order: number; active: boolean };

export type NodoDeCategoria<C extends Categoria> = {
  categoria: C;
  nivel: number;
  /** Productos de la categoría y de sus subcategorías. */
  productos: number;
  /** Hermanas vecinas en el orden, para subir y bajar. */
  anterior: C | null;
  siguiente: C | null;
};

/**
 * Categorías como árbol (VEN-10): cada una bajo su madre, en su orden, con cuántos productos tiene
 * contando las subcategorías. Una categoría cuya madre no está queda en la raíz.
 */
export function arbolDeCategorias<C extends Categoria>(
  categorias: readonly C[],
  productos: readonly { category_id: string | null }[],
): NodoDeCategoria<C>[] {
  const ids = new Set(categorias.map((c) => c.id));
  const raiz = (c: C) => !c.parent_id || !ids.has(c.parent_id) || c.parent_id === c.id;
  const hijas = new Map<string | null, C[]>();
  for (const c of categorias) {
    const clave = raiz(c) ? null : c.parent_id;
    hijas.set(clave, [...(hijas.get(clave) ?? []), c]);
  }
  for (const lista of hijas.values()) {
    lista.sort((a, b) => Number(b.active) - Number(a.active) || a.sort_order - b.sort_order || a.name.localeCompare(b.name, "es"));
  }
  const directos = new Map<string, number>();
  for (const p of productos) if (p.category_id) directos.set(p.category_id, (directos.get(p.category_id) ?? 0) + 1);

  const salida: NodoDeCategoria<C>[] = [];
  const vistas = new Set<string>();
  const total = (id: string, camino: Set<string>): number =>
    (directos.get(id) ?? 0) + (hijas.get(id) ?? []).filter((h) => !camino.has(h.id)).reduce((s, h) => s + total(h.id, new Set([...camino, h.id])), 0);
  const recorrer = (padre: string | null, nivel: number) => {
    const lista = hijas.get(padre) ?? [];
    lista.forEach((c, i) => {
      if (vistas.has(c.id)) return;
      vistas.add(c.id);
      salida.push({ categoria: c, nivel, productos: total(c.id, new Set([c.id])), anterior: lista[i - 1] ?? null, siguiente: lista[i + 1] ?? null });
      recorrer(c.id, nivel + 1);
    });
  };
  recorrer(null, 0);
  return salida;
}

/** La categoría y todas sus subcategorías (para filtrar «Ver sus productos»). */
export function conSubcategorias(id: string, categorias: readonly { id: string; parent_id: string | null }[]): Set<string> {
  const ids = new Set([id]);
  for (let crecio = true; crecio; ) {
    crecio = false;
    for (const c of categorias) {
      if (c.parent_id && ids.has(c.parent_id) && !ids.has(c.id)) {
        ids.add(c.id);
        crecio = true;
      }
    }
  }
  return ids;
}

/** «1 producto», «5 productos», «Sin productos». */
export function cuantosProductos(n: number): string {
  if (n === 0) return i18nT("No products");
  return n === 1 ? i18nT("1 product") : i18nT("{number} products", { number: formatNumber(n) });
}

// ------------------------------------------------------------------ productos: filtros y vista

export type FiltrosProductos = { aliado?: string; categoria?: string; q?: string; vista?: string; producto?: string };

/** Query de `/comercio/productos` que conserva filtros, vista y ficha abierta. */
export function hrefProductos(f: FiltrosProductos): string {
  const qs = new URLSearchParams();
  if (f.aliado) qs.set("aliado", f.aliado);
  if (f.categoria) qs.set("categoria", f.categoria);
  if (f.q?.trim()) qs.set("q", f.q.trim());
  if (f.vista) qs.set("vista", f.vista);
  if (f.producto) qs.set("producto", f.producto);
  return `/commerce/products${qs.size ? `?${qs.toString()}` : ""}`;
}

/** Busca sin tildes ni mayúsculas: «camiseta» encuentra «Camiseta básica». */
export function coincide(texto: string, busqueda: string): boolean {
  const limpio = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  return limpio(texto).includes(limpio(busqueda.trim()));
}

/** Editor de una categoría (`nueva` para crearla), conservando la vista. */
export function hrefCategoria(id: string, vista = ""): string {
  const qs = new URLSearchParams({ categoria: id });
  if (vista) qs.set("vista", vista);
  return `/commerce/categories?${qs.toString()}`;
}

/** Editor de un aliado (`nuevo` para crearlo). */
export function hrefAliado(id: string): string {
  return `/commerce/partners?aliado=${encodeURIComponent(id)}`;
}
