import type { components } from "@/lib/api/schema";

/**
 * Tipos de pago del negocio (ADR-0220, SPEC-59): contra entrega, una cuenta bancaria por tipo de transferencia y
 * una cuenta Wompi por tipo de pago en línea. El servidor valida y aplica el tope del plan; aquí solo se arma el
 * cuerpo, se avisa lo que falta antes de enviar y se cuenta el cupo en palabras.
 */

export type TipoDePago = components["schemas"]["TipoDePagoOut"];
export type TiposDePago = components["schemas"]["TiposDePagoOut"];
export type SeleccionDePagos = components["schemas"]["SeleccionOut"];
export type Kind = TipoDePago["kind"];

export const NOMBRE_DE_KIND: Record<Kind, string> = {
  contra_entrega: "Contra entrega",
  transferencia: "Pago con transferencia",
  pago_en_linea: "Pago en línea",
};

export const DESCRIPCION_DE_KIND: Record<Kind, string> = {
  contra_entrega: "El cliente paga al recibir. No necesita comprobación y no cuenta para el tope del plan.",
  transferencia: "El agente envía esta cuenta y pide el comprobante.",
  pago_en_linea: "El agente envía un link de pago de esta cuenta Wompi y confirma cuando se paga.",
};

export type FormularioDeTipo = {
  nombre: string;
  instructions: string;
  // transferencia
  entity: string;
  accountType: string;
  accountNumber: string;
  holderName: string;
  holderDocument: string;
  proof_required: boolean;
  ocr_enabled: boolean;
  // pago en línea
  cuenta_id: string;
};

export function formularioVacio(): FormularioDeTipo {
  return {
    nombre: "",
    instructions: "",
    entity: "",
    accountType: "",
    accountNumber: "",
    holderName: "",
    holderDocument: "",
    proof_required: true,
    ocr_enabled: true,
    cuenta_id: "",
  };
}

export function formularioDesde(tipo: TipoDePago): FormularioDeTipo {
  const c = tipo.config as Record<string, unknown>;
  const texto = (k: string) => (typeof c[k] === "string" ? (c[k] as string) : "");
  return {
    ...formularioVacio(),
    nombre: tipo.nombre,
    instructions: tipo.instructions,
    entity: texto("entity"),
    accountType: texto("accountType"),
    accountNumber: texto("accountNumber"),
    holderName: texto("holderName"),
    holderDocument: texto("holderDocument"),
    proof_required: c.proof_required !== false,
    ocr_enabled: c.ocr_enabled !== false,
    cuenta_id: texto("cuenta_id"),
  };
}

/** La config que espera el servidor según el `kind`. Contra entrega no lleva. */
export function configDe(kind: Kind, f: FormularioDeTipo): Record<string, unknown> {
  if (kind === "transferencia") {
    return {
      entity: f.entity.trim(),
      accountType: f.accountType.trim(),
      accountNumber: f.accountNumber.trim(),
      holderName: f.holderName.trim(),
      holderDocument: f.holderDocument.trim(),
      proof_required: f.proof_required,
      ocr_enabled: f.ocr_enabled && f.proof_required,
    };
  }
  if (kind === "pago_en_linea") return { cuenta_id: f.cuenta_id };
  return {};
}

/** Qué falta antes de enviar, o `null`. El servidor repite estas reglas. */
export function problemaDelFormulario(kind: Kind, f: FormularioDeTipo): string | null {
  if (!f.nombre.trim()) return "Ponle un nombre al tipo de pago.";
  if (kind === "transferencia") {
    if (!f.entity.trim()) return "Indica el banco o la entidad.";
    if (!f.accountNumber.trim()) return "Indica el número de la cuenta.";
  }
  if (kind === "pago_en_linea" && !f.cuenta_id) return "Elige la cuenta Wompi con la que se cobra.";
  return null;
}

/** «2 de 4 tipos de pago»: contra entrega no cuenta; sin tope, solo lo usado. */
export function usoEnPalabras(uso: TiposDePago["uso"]): string {
  const cuantos = uso.usados === 1 ? "1 tipo de pago" : `${uso.usados} tipos de pago`;
  return uso.limite === null ? cuantos : `${uso.usados} de ${uso.limite} tipos de pago`;
}

export function topeAlcanzado(uso: TiposDePago["uso"]): boolean {
  return uso.limite !== null && uso.usados >= uso.limite;
}

/** Resumen de la fila de Configuración: lo que el negocio ofrece hoy. */
export function resumenDePagos(items: TipoDePago[]): string {
  const activos = items.filter((t) => t.enabled);
  if (activos.length === 0) return "Sin formas de pago activas";
  const kinds = (["contra_entrega", "transferencia", "pago_en_linea"] as const).filter((k) => activos.some((t) => t.kind === k));
  return kinds.map((k) => NOMBRE_DE_KIND[k]).join(" · ");
}

/** Lo que ofrece un agente sin selección propia: todo lo encendido que no es en línea y el pago en línea predeterminado. */
export function idsPorDefecto(tipos: TipoDePago[]): string[] {
  return tipos.filter((t) => t.enabled && (t.kind !== "pago_en_linea" || t.is_default)).map((t) => t.id);
}

/** Marcar un pago en línea desmarca el otro: un agente cobra con una sola cuenta. */
export function alternarTipo(tipos: TipoDePago[], elegidos: string[], id: string): string[] {
  if (elegidos.includes(id)) return elegidos.filter((x) => x !== id);
  const nuevo = tipos.find((t) => t.id === id);
  const sinOtroEnLinea = nuevo?.kind === "pago_en_linea" ? elegidos.filter((x) => tipos.find((t) => t.id === x)?.kind !== "pago_en_linea") : elegidos;
  return [...sinOtroEnLinea, id];
}

export function mismosIds(a: string[], b: string[]): boolean {
  return a.length === b.length && [...a].sort().join() === [...b].sort().join();
}
