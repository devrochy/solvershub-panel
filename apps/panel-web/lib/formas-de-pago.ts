import { idsPorDefecto, mismosIds, type Kind, type SeleccionDePagos, type TipoDePago } from "@/lib/tipos-de-pago";
import { localized, t as texto } from "@/lib/i18n";

/**
 * Formas de pago del agente de Ventas vistas por método (contra entrega, transferencia y pago en línea), para la
 * ruta de creación y el guion. Salen de los tipos de pago del negocio y de la selección del agente (ADR-0220,
 * SPEC-59): ya no hay un recurso aparte, solo `payment-types`. Las cuentas y las instrucciones viven en
 * Configuración › Pagos.
 */

export type Metodo = "efectivo_contraentrega" | "transferencia" | "pago_en_linea";
export type EstadoDeForma = "activa" | "falta_configurar" | "apagada";

export type FormaDePago = {
  method: Metodo;
  label: string;
  /** El agente ofrece al menos un tipo de este método. */
  enabled: boolean;
  estado: EstadoDeForma;
  /** Por qué no se puede encender (el negocio no tiene un tipo de este método); vacío si nada. */
  falta: string;
  /** Tipos del negocio que el agente ofrece de este método. */
  nombres: string[];
};

export type FormasDePago = {
  forms: FormaDePago[];
  transfer_proof_required: boolean;
  pago_en_linea_disponible: boolean;
  /** Tipos del negocio (todos) y los ids que el agente ofrece hoy: de aquí se arma lo que se guarda. */
  tipos: TipoDePago[];
  seleccion: string[];
};

const KIND_DE: Record<Metodo, Kind> = {
  efectivo_contraentrega: "contra_entrega",
  transferencia: "transferencia",
  pago_en_linea: "pago_en_linea",
};

const ETIQUETA: Record<Metodo, string> = localized(() => ({
  efectivo_contraentrega: texto("Cash on delivery"),
  transferencia: texto("Bank transfer"),
  pago_en_linea: texto("Online payment"),
}));

const FALTA: Record<Metodo, string> = localized(() => ({
  efectivo_contraentrega: texto("Create it in Settings › Payments."),
  transferencia: texto("Add an account in Settings › Payments."),
  pago_en_linea: texto("Connect Wompi in Settings › Payments."),
}));

const METODOS: Metodo[] = ["efectivo_contraentrega", "transferencia", "pago_en_linea"];

/** Lo que el agente ofrece, por método, a partir de los tipos del negocio y los ids elegidos. */
export function formasDesde(tipos: TipoDePago[], seleccion: string[]): FormasDePago {
  const elegidos = new Set(seleccion);
  const forms = METODOS.map((method): FormaDePago => {
    const delKind = tipos.filter((t) => t.kind === KIND_DE[method]);
    const ofrecidos = delKind.filter((t) => elegidos.has(t.id));
    const enabled = ofrecidos.length > 0;
    const hay = delKind.some((t) => t.enabled);
    return {
      method,
      label: ETIQUETA[method],
      enabled,
      estado: enabled ? "activa" : "apagada",
      falta: enabled || hay ? "" : FALTA[method],
      nombres: ofrecidos.map((t) => t.nombre),
    };
  });
  const comprobante = tipos.some((t) => t.kind === "transferencia" && elegidos.has(t.id) && t.config.proof_required !== false);
  return {
    forms,
    transfer_proof_required: comprobante,
    pago_en_linea_disponible: tipos.some((t) => t.kind === "pago_en_linea" && t.enabled),
    tipos,
    seleccion,
  };
}

export function formasDeSeleccion(tipos: TipoDePago[], seleccion: SeleccionDePagos): FormasDePago {
  return formasDesde(tipos, seleccion.items.map((t) => t.id));
}

/** Si el método tiene algún tipo encendido en el negocio, o sea, si se puede encender para el agente. */
export function sePuedeEncender(formas: FormasDePago, metodo: Metodo): boolean {
  return formas.tipos.some((t) => t.enabled && t.kind === KIND_DE[metodo]);
}

/**
 * Los ids que quedan al aplicar lo elegido por método: un método apagado quita todos sus tipos; uno que ya se
 * ofrecía conserva los suyos; uno recién encendido suma los encendidos del negocio (en línea, solo el
 * predeterminado o el primero).
 */
export function idsDeLasElegidas(formas: FormasDePago, elegidas: Partial<Record<Metodo, boolean>>): string[] {
  const ids: string[] = [];
  for (const f of formas.forms) {
    if (!(elegidas[f.method] ?? f.enabled)) continue;
    const delKind = formas.tipos.filter((t) => t.kind === KIND_DE[f.method]);
    if (f.enabled) {
      ids.push(...delKind.filter((t) => formas.seleccion.includes(t.id)).map((t) => t.id));
    } else {
      const encendidos = delKind.filter((t) => t.enabled);
      const nuevos = f.method === "pago_en_linea" ? [encendidos.find((t) => t.is_default) ?? encendidos[0]].filter(Boolean) : encendidos;
      ids.push(...nuevos.map((t) => t.id));
    }
  }
  return ids;
}

export type ResultadoDeGuardar = { ok: true; seleccion: string[] } | { ok: false; error: string };

/**
 * Guarda lo que el agente ofrece: `PUT payment-types`, o `DELETE` si es lo de por defecto (así sigue lo que cambie
 * el negocio). Lo comparten Personalizar y la estación 2 de la ruta.
 */
export async function guardarSeleccion(agenteId: string, tipos: TipoDePago[], ids: string[]): Promise<ResultadoDeGuardar> {
  if (ids.length === 0) return { ok: false, error: texto("Leave at least one payment method on.") };
  const ruta = `/api/pack/commerce/agents/${agenteId}/payment-types`;
  const porDefecto = mismosIds(ids, idsPorDefecto(tipos));
  try {
    const res = porDefecto
      ? await fetch(ruta, { method: "DELETE" })
      : await fetch(ruta, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ type_ids: ids }) });
    if (!res.ok) {
      const cuerpo = await res.json().catch(() => null);
      return { ok: false, error: cuerpo?.error?.message ?? texto("We couldn't save the payment methods. Try again.") };
    }
    const cuerpo = porDefecto ? null : ((await res.json().catch(() => null)) as SeleccionDePagos | null);
    return { ok: true, seleccion: cuerpo?.items ? cuerpo.items.map((t) => t.id) : ids };
  } catch {
    return { ok: false, error: texto("We couldn't connect to the server. Check your connection and try again.") };
  }
}
