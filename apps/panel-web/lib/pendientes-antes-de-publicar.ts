/**
 * Lo que queda por configurar antes de publicar, en un solo lugar (HU-UX-34, parte 3). Reemplaza los avisos sueltos
 * de la estación 5 por una lista con dos grupos:
 *
 * - **Obligatorio para publicar**: solo el agente que ofrece «Pago en línea» cuando el negocio ya no tiene un tipo
 *   de pago en línea encendido (por ejemplo, se quitó la cuenta Wompi después de elegirlo). Se calcula en el panel
 *   con las formas de pago que ya carga; no hay campo nuevo en la API ni la API rechaza `publish` (enmienda del
 *   ADR-0155, decisión del dueño 2026-12-11, opción B).
 * - **Opcional**: lo demás (los requisitos de las habilidades y las formas de pago a medias). Solo avisa.
 *
 * Es el único lugar que lo dice (dueño, 2026-12-22: avisos limpios y sin repetir): el semáforo «Listo para responder»
 * se retiró. Lo que el agente necesita para su propio trabajo (el horario o los tipos de cita en Agenda, los productos en Ventas) va marcado como
 * `necesario`: no bloquea «Publicar», pero la línea lo dice y la lista sale abierta.
 */
import type { Requirement } from "@/lib/api/types";
import type { FormasDePago, Metodo } from "@/lib/formas-de-pago";
import { copiaDelRequisito } from "@/lib/requisitos-de-agente";
import { t } from "@/lib/i18n";

export type AjusteDelPendiente = "pagos";

export interface PendienteDePublicar {
  id: string;
  titulo: string;
  descripcion: string;
  /** Si se resuelve en un panel lateral sin salir de la pantalla. */
  ajuste?: AjusteDelPendiente;
  /** Si no, a dónde lleva «Configurar» (se abre en otra pestaña para no perder el recorrido). */
  href?: string;
  /** Sin esto el agente responde, pero no puede hacer su trabajo principal. */
  necesario?: boolean;
}

export interface PendientesDePublicar {
  obligatorios: PendienteDePublicar[];
  opcionales: PendienteDePublicar[];
}

const RUTA_DE_PAGOS = "/settings?seccion=pagos";

export function pendientesAntesDePublicar(
  requisitos: readonly Requirement[],
  formas: FormasDePago | null,
  elegidas: Partial<Record<Metodo, boolean>>,
  {
    conDatos = false,
    propias = new Set(),
  }: {
    /** Ya cargó datos: «Carga tu catálogo» y parecidos dejan de ser un pendiente. */
    conDatos?: boolean;
    /** Las habilidades de este tipo de agente; las demás (Agenda en Inmobiliaria) son complementos. */
    propias?: ReadonlySet<string>;
  } = {},
): PendientesDePublicar {
  const obligatorios: PendienteDePublicar[] = [];
  const enLinea = formas?.forms.find((f) => f.method === "pago_en_linea");
  if (formas && enLinea && (elegidas.pago_en_linea ?? enLinea.enabled) && !formas.pago_en_linea_disponible) {
    obligatorios.push({
      id: "pago-en-linea",
      titulo: t("Turn on an online payment type"),
      descripcion: t("Your agent offers “Online payment”, but the business no longer has one turned on. Connect Wompi or remove that payment method."),
      ajuste: "pagos",
    });
  }
  const sinPagoEnLinea = formas !== null && !(elegidas.pago_en_linea ?? enLinea?.enabled);
  const vigentes = requisitos.filter(
    (r) => !(conDatos && r.kind === "sin_contenido") && !(sinPagoEnLinea && r.skill === "pack_payments"),
  );
  const opcionales = vigentes.map((r): PendienteDePublicar => {
    const copia = copiaDelRequisito(r);
    const deLosPagos = copia.href === RUTA_DE_PAGOS;
    return {
      id: `${r.skill}-${r.kind}`,
      titulo: copia.titulo,
      descripcion: copia.descripcion,
      ...(propias.has(r.skill) ? { necesario: true } : {}),
      ...(deLosPagos ? { ajuste: "pagos" as const } : { href: copia.href }),
    };
  });
  // Una forma de pago a medias (p. ej. «Transferencia» sin cuenta) la veía el semáforo; ahora se dice aquí. La de
  // «Pago en línea» ya está cubierta por su obligatorio o por el requisito de Wompi, así que no se repite.
  const yaDicePagoEnLinea = obligatorios.length > 0 || opcionales.some((o) => o.ajuste === "pagos");
  for (const f of formas?.forms ?? []) {
    if (f.estado !== "falta_configurar") continue;
    if (f.method === "pago_en_linea" && yaDicePagoEnLinea) continue;
    opcionales.push({ id: `forma-${f.method}`, titulo: f.label, descripcion: f.falta, ajuste: "pagos" });
  }
  return { obligatorios, opcionales };
}

/** La línea del aviso: lo obligatorio manda, luego lo necesario; lo opcional solo invita, sin tono de alarma. */
export function textoDePendientes(obligatorios: number, opcionales: number, necesarioPara?: string): string {
  if (obligatorios > 0) return obligatorios === 1 ? t("Before publishing: 1 thing left") : t("Before publishing: {obligatorios} things left", { obligatorios });
  if (necesarioPara) return t("Complete this so {necesarioPara} can do its job", { necesarioPara });
  return opcionales === 1 ? t("You can complete {opcionales} thing later", { opcionales }) : t("You can complete {opcionales} things later", { opcionales });
}

/** «Publicar necesita 1 cosa obligatoria» / «… 2 cosas obligatorias». */
export function textoDeObligatorios(n: number): string {
  return n === 1 ? t("Publishing requires {n} mandatory thing", { n }) : t("Publishing requires {n} mandatory things", { n });
}
