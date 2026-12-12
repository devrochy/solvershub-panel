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
 * HU-UX-35: es el único lugar que detalla lo ámbar; el semáforo «Listo para responder» ya no lo repite.
 */
import type { Requirement } from "@/lib/api/types";
import type { FormasDePago, Metodo } from "@/lib/formas-de-pago";
import { copiaDelRequisito } from "@/lib/requisitos-de-agente";

export type AjusteDelPendiente = "pagos";

export interface PendienteDePublicar {
  id: string;
  titulo: string;
  descripcion: string;
  /** Si se resuelve en un panel lateral sin salir de la pantalla. */
  ajuste?: AjusteDelPendiente;
  /** Si no, a dónde lleva «Configurar» (se abre en otra pestaña para no perder el recorrido). */
  href?: string;
}

export interface PendientesDePublicar {
  obligatorios: PendienteDePublicar[];
  opcionales: PendienteDePublicar[];
}

const RUTA_DE_PAGOS = "/configuracion?seccion=pagos";

export function pendientesAntesDePublicar(
  requisitos: readonly Requirement[],
  formas: FormasDePago | null,
  elegidas: Partial<Record<Metodo, boolean>>,
): PendientesDePublicar {
  const obligatorios: PendienteDePublicar[] = [];
  const enLinea = formas?.forms.find((f) => f.method === "pago_en_linea");
  if (formas && enLinea && (elegidas.pago_en_linea ?? enLinea.enabled) && !formas.pago_en_linea_disponible) {
    obligatorios.push({
      id: "pago-en-linea",
      titulo: "Activa un tipo de pago en línea",
      descripcion: "Tu agente ofrece «Pago en línea», pero el negocio ya no tiene uno encendido. Conecta Wompi o quita esa forma de pago.",
      ajuste: "pagos",
    });
  }
  const opcionales = requisitos.map((r): PendienteDePublicar => {
    const copia = copiaDelRequisito(r);
    const deLosPagos = copia.href === RUTA_DE_PAGOS;
    return {
      id: `${r.skill}-${r.kind}`,
      titulo: copia.titulo,
      descripcion: copia.descripcion,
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

/** «Publicar necesita 1 cosa obligatoria» / «… 2 cosas obligatorias». */
export function textoDeObligatorios(n: number): string {
  return `Publicar necesita ${n} ${n === 1 ? "cosa obligatoria" : "cosas obligatorias"}`;
}
