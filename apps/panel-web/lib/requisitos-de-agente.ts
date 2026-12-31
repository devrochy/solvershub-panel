/**
 * Avisos de «falta configurar» del editor de agentes (HU-AOS-50, ADR-0155).
 *
 * El backend dice qué le falta al negocio (`kind`, la habilidad y la sección); aquí se traduce a
 * lenguaje de negocio y se elige a qué pantalla lleva. Nunca se muestra la clave cruda. Es un aviso:
 * publicar no se bloquea.
 */
import type { Requirement } from "@/lib/api/types";
import { CONTENIDO } from "@/lib/primeros-pasos";
import { localizedList, t } from "@/lib/i18n";

export interface CopiaDeRequisito {
  /** Lo que falta, en una frase. */
  titulo: string;
  descripcion: string;
  /** Texto del enlace (lo que pasa al pulsarlo). */
  accion: string;
  href: string;
}

export function copiaDelRequisito(r: Requirement): CopiaDeRequisito {
  if (r.kind === "sin_contenido" && r.content) {
    const contenido = CONTENIDO[r.content];
    return { titulo: contenido.titulo, descripcion: contenido.descripcion, accion: contenido.accion, href: contenido.href };
  }
  return {
    titulo: t("Set up {title}", { title: r.title }),
    descripcion: r.explanation || t("Complete its details so your agent can use it."),
    accion: t("Set up"),
    href: `/skills/${encodeURIComponent(r.skill)}`,
  };
}

/** Dónde se hace cada salida del panel, en palabras («Comercio › Productos»), para la bienvenida sin enlaces. */
const LUGARES: readonly [string, string][] = localizedList(() => [
  ["/commerce/products", t("Commerce › Products")],
  ["/calendar", t("Calendar")],
  ["/collections/customers", t("Collections › Customers")],
  ["/settings?seccion=pagos", t("Settings › Payments")],
  ["/connections", t("Connections")],
  ["/skills", t("Skills")],
]);

/**
 * Dónde se hace después lo que enlaza `href` (HU-UX-28): en la bienvenida el panel no se puede abrir mientras el
 * recorrido está pendiente, así que el aviso lo dice con texto. Sin un lugar conocido, «el panel».
 */
export function lugarDeLaRuta(href: string): string {
  return LUGARES.find(([prefijo]) => href === prefijo || href.startsWith(`${prefijo}/`) || href.startsWith(`${prefijo}?`))?.[1] ?? t("the panel");
}

/** Los avisos que tocan a una habilidad (para ponerlos junto a sus superpoderes). */
export function requisitosDeHabilidad(requisitos: Requirement[], habilidad: string): Requirement[] {
  return requisitos.filter((r) => r.skill === habilidad);
}
