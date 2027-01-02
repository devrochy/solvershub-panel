import type { Superpower } from "@/lib/api/types";
import type { FormasDePago, Metodo } from "@/lib/formas-de-pago";
import { t } from "@/lib/i18n";

/**
 * Superpoderes que activa el servidor (fase 3 de «Lo que sabe»; ver `core/agents/procedimientos_de_pago.py` en
 * agent-core). El dueño ya no los enciende a mano:
 *
 * - «Pago en línea» y «Comprobar transferencia» están activos si el agente ofrece ese método de cobro (ADR-0220).
 * - «Tomar un pedido» está siempre activo en Ventas.
 *
 * Aquí solo se calcula lo que la pantalla muestra y el estado que el editor debe guardar; la regla de verdad la
 * aplica el servidor al publicar. Sin las formas de pago (no cargaron o el agente no tiene Comercio) los de pago
 * no se tratan como automáticos: vuelven a ser un interruptor, como antes.
 */

export const SIEMPRE_ACTIVOS: ReadonlySet<string> = new Set(["pack_commerce.tomar_pedido"]);

const METODO_DE_PODER: Record<string, Metodo> = {
  "pack_commerce.pago_en_linea": "pago_en_linea",
  "pack_commerce.comprobar_transferencia": "transferencia",
};

/**
 * Lo único que el dueño decide además de lo que el agente ya sabe hacer. Lo demás del catálogo es su oficio («Tomar
 * un pedido», «Agendar una cita», «Promesa de pago»…) y no se pregunta al crearlo (dueño, 2026-12-22). Un superpoder
 * nuevo que sea optativo se suma aquí para que la creación lo pregunte.
 */
const OPCIONALES: ReadonlySet<string> = new Set(["pack_invoicing.facturacion"]);

export function esOpcional(id: string): boolean {
  return OPCIONALES.has(id);
}

export type Automatico = {
  /** Cómo debe quedar el superpoder en el borrador. */
  activo: boolean;
  /** Qué se le dice al dueño, en una frase. */
  linea: string;
};

export type Automaticos = Record<string, Automatico>;

/** Los superpoderes del catálogo que el servidor activa solo, con su estado actual. */
export function automaticosDe(catalogo: Pick<Superpower, "id">[], formas: FormasDePago | null): Automaticos {
  const salida: Automaticos = {};
  for (const { id } of catalogo) {
    if (SIEMPRE_ACTIVOS.has(id)) {
      salida[id] = { activo: true, linea: t("Always on: it's what lets it take orders.") };
      continue;
    }
    const metodo = METODO_DE_PODER[id];
    const forma = metodo && formas ? formas.forms.find((f) => f.method === metodo) : undefined;
    if (!forma) continue;
    const nombre = forma.label.toLowerCase();
    salida[id] = forma.enabled
      ? { activo: true, linea: t("Active because this agent offers {nombre}.", { nombre }) }
      : {
          activo: false,
          linea: t("Not on: this agent doesn't offer {nombre}.{value}", { nombre, value: forma.falta ? ` ${forma.falta}` : "" }),
        };
  }
  return salida;
}

/**
 * Lo automático mientras se crea el agente: como `automaticosDe`, pero con las formas de pago marcadas en la pantalla
 * (aún sin guardar). Si el borrador llega sin ninguno de sus superpoderes propios, se encienden todos: la creación ya
 * no los muestra y sin ellos no se podría publicar. Si tiene alguno, lo que se apagó a mano en Personalizar se respeta.
 */
export function automaticosAlCrear(
  catalogo: Pick<Superpower, "id">[],
  formas: FormasDePago | null,
  elegidas: Partial<Record<Metodo, boolean>>,
  superpoderes: Record<string, { activo: boolean } | undefined>,
): Automaticos {
  const marcadas = formas && {
    ...formas,
    forms: formas.forms.map((f) => ({ ...f, enabled: elegidas[f.method] ?? f.enabled })),
  };
  const salida = automaticosDe(catalogo, marcadas);
  const propios = catalogo.filter(({ id }) => !esOpcional(id) && !(id in METODO_DE_PODER));
  if (propios.some(({ id }) => superpoderes[id]?.activo)) return salida;
  for (const { id } of propios) salida[id] ??= { activo: true, linea: t("Comes with this type of agent.") };
  return salida;
}

/** El estado del editor con lo automático puesto como lo dejará el servidor (conserva las frases propias). */
export function conAutomaticos<T extends { superpoderes: Record<string, { activo: boolean; frases: string[] }> }>(
  estado: T,
  automaticos: Automaticos,
): T {
  const superpoderes = { ...estado.superpoderes };
  let cambio = false;
  for (const [id, auto] of Object.entries(automaticos)) {
    const actual = superpoderes[id] ?? { activo: false, frases: [] };
    if (actual.activo === auto.activo && superpoderes[id]) continue;
    superpoderes[id] = { ...actual, activo: auto.activo };
    cambio = true;
  }
  return cambio ? { ...estado, superpoderes } : estado;
}
