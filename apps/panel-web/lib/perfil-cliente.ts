import type { LeadCampoPerfil } from "@/lib/api/types";
import { localized, t } from "@/lib/i18n";

/** Campos que no se pintan como texto en el formulario. */
export const CAMPOS_OCULTOS = new Set(["avatar_url", "pais_telefono", "latitud", "longitud"]);

/** La foto y el país del teléfono se manejan con controles propios. */
const SIN_VALIDAR = new Set(["avatar_url", "pais_telefono"]);

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_HTTP = /^https?:\/\//i;

export const PLACEHOLDERS: Record<string, string> = localized(() => ({
  name: t("E.g. Ana María"),
  apellido: t("E.g. Gómez"),
  alias: t("E.g. Anita"),
  phone: "300 123 4567",
  email: "ana@correo.com",
  tipo_documento: t("Choose a type"),
  id_document: t("E.g. 1020304050"),
  address: t("E.g. Calle 45 # 12-30, Apt 201"),
  municipio: t("E.g. Medellín"),
  departamento: t("E.g. Antioquia"),
  pais: t("E.g. Colombia"),
  latitud: t("E.g. 6.2442"),
  longitud: t("E.g. -75.5812"),
  clasificacion: t("Choose a classification"),
}));

export function placeholderDe(campo: LeadCampoPerfil): string | undefined {
  return PLACEHOLDERS[campo.key];
}

export function campoVisible(campo: LeadCampoPerfil): boolean {
  return !CAMPOS_OCULTOS.has(campo.key);
}

function digitos(valor: string): number {
  return valor.replace(/\D+/g, "").length;
}

function numero(valor: string): number | null {
  if (!valor.trim()) return null;
  const n = Number(valor.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export function validarCampoPerfil(
  campo: LeadCampoPerfil,
  valor: string,
  valores: Record<string, string>,
): string | null {
  const texto = valor.trim();
  if (campo.required && !texto) {
    return campo.key === "name" ? t("The name can't be empty.") : t("This field is required.");
  }
  if (texto.length > campo.max_length) return t("{max_length} characters max.", { max_length: campo.max_length });
  if (campo.tipo === "email" && texto && !CORREO.test(texto)) {
    return t("Enter a valid email, for example ana@correo.com.");
  }
  if (campo.tipo === "telefono" && texto && (digitos(texto) < 7 || digitos(texto) > 15)) {
    return t("Enter a valid phone number (7 to 15 digits).");
  }
  if (campo.tipo === "url" && texto && !URL_HTTP.test(texto)) {
    return t("The photo must be an http(s) link.");
  }
  if (campo.tipo === "opciones" && texto && campo.options.length > 0) {
    if (!campo.options.some((opcion) => opcion.value === texto)) return t("Choose an option from the list.");
  }
  if (campo.tipo === "numero" && texto && numero(texto) === null) return t("Enter a valid number.");
  if (campo.key === "latitud" || campo.key === "longitud") {
    const latitud = valores.latitud?.trim() ?? "";
    const longitud = valores.longitud?.trim() ?? "";
    if (Boolean(latitud) !== Boolean(longitud)) return t("Latitude and longitude go together.");
    const n = numero(texto);
    if (texto && n !== null) {
      const limite = campo.key === "latitud" ? 90 : 180;
      if (n < -limite || n > limite) return t("Must be between -{limite} and {limite}.", { limite });
    }
  }
  return null;
}

export function validarPerfilCliente(
  campos: LeadCampoPerfil[],
  valores: Record<string, string>,
): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const campo of campos) {
    if (SIN_VALIDAR.has(campo.key)) continue;
    const error = validarCampoPerfil(campo, valores[campo.key] ?? "", valores);
    if (error) errores[campo.key] = error;
  }
  return errores;
}
