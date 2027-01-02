import { quoted, t } from "@/lib/i18n";

/**
 * Mensajes de validación en español (HU-UX-13). Un solo lugar para el texto, para que lo escriba igual
 * el formulario generado desde JSON Schema (`errorDeCampo`) y el gestor de la validación nativa del
 * navegador (`mensajeDeValidacion`), cuya burbuja sale en el idioma del navegador (en inglés en un Chrome en-US).
 */

export const mensajeObligatorio = (etiqueta: string) => t("{etiqueta} is required.", { etiqueta });

/** Rango numérico: «debe estar entre A y B» si hay los dos límites, o «mayor/menor o igual a». `null` si cumple. */
export function mensajeDeRango(etiqueta: string, n: number, minimo?: number | null, maximo?: number | null): string | null {
  const hayMin = minimo != null && Number.isFinite(minimo);
  const hayMax = maximo != null && Number.isFinite(maximo);
  if (hayMin && hayMax && (n < minimo! || n > maximo!)) return t("{etiqueta} must be between {minimo} and {maximo}.", { etiqueta, minimo, maximo });
  if (hayMin && n < minimo!) return t("{etiqueta} must be greater than or equal to {minimo}.", { etiqueta, minimo });
  if (hayMax && n > maximo!) return t("{etiqueta} must be less than or equal to {maximo}.", { etiqueta, maximo });
  return null;
}

export const mensajeEntero = (etiqueta: string) => t("{etiqueta} must be a whole number.", { etiqueta });
export const mensajeNumero = (etiqueta: string) => t("{etiqueta} must be a number.", { etiqueta });
export const CORREO_INVALIDO = () => t("Enter a valid email, for example ana@correo.com.");

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function humanizar(nombre: string): string {
  const texto = nombre.replace(/[_-]+/g, " ").trim();
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : t("This field");
}

/** Nombre del campo entre «», tomado de su `<label>` (sin el « *(obligatorio)» que agrega `Field`). */
export function etiquetaDeControl(el: Control): string {
  const deLabel = el.labels?.[0]?.textContent ?? "";
  const limpia = deLabel
    .replace(/\s*\*?\s*\(obligatorio\)\s*$/i, "")
    .replace(/\s*\*\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
  const texto = limpia && limpia.length <= 80 ? limpia : (el.getAttribute("aria-label") ?? humanizar(el.name || el.id));
  return quoted(texto);
}

/** Mensaje en español de por qué el control no cumple su validación nativa (`required`, `min`, `type=email`…). */
export function mensajeDeValidacion(el: Control): string {
  const etiqueta = etiquetaDeControl(el);
  const v = el.validity;
  const tipo = el instanceof HTMLInputElement ? el.type : el instanceof HTMLSelectElement ? "select" : "textarea";
  const numerico = tipo === "number" || tipo === "range";

  if (v.customError) return el.validationMessage;
  if (v.valueMissing) {
    if (tipo === "checkbox") return t("Check {etiqueta} to continue.", { etiqueta });
    if (tipo === "radio") return t("Choose an option.");
    if (tipo === "select" || tipo === "select-one") return t("Choose an option in {etiqueta}.", { etiqueta });
    if (tipo === "file") return t("Choose a file in {etiqueta}.", { etiqueta });
    return mensajeObligatorio(etiqueta);
  }
  if (v.typeMismatch) {
    if (tipo === "email") return CORREO_INVALIDO();
    if (tipo === "url") return t("{etiqueta} must be a full web address, for example https://ejemplo.com.", { etiqueta });
    return t("{etiqueta} isn't valid.", { etiqueta });
  }
  if (v.badInput) return numerico ? mensajeNumero(etiqueta) : t("{etiqueta} isn't valid.", { etiqueta });
  if (v.rangeUnderflow || v.rangeOverflow) {
    const el_ = el as HTMLInputElement;
    if (numerico) {
      const msg = mensajeDeRango(etiqueta, Number(el_.value), el_.min === "" ? null : Number(el_.min), el_.max === "" ? null : Number(el_.max));
      if (msg) return msg;
    }
    return v.rangeUnderflow
      ? t("{etiqueta} can't be before {min}.", { etiqueta, min: el_.min })
      : t("{etiqueta} can't be after {max}.", { etiqueta, max: el_.max });
  }
  if (v.stepMismatch) {
    const paso = (el as HTMLInputElement).step;
    return numerico && (paso === "" || paso === "1") ? mensajeEntero(etiqueta) : t("{etiqueta} isn't a valid value.", { etiqueta });
  }
  if (v.tooShort) return t("{etiqueta} must be at least {minLength} characters.", { etiqueta, minLength: (el as HTMLInputElement).minLength });
  if (v.tooLong) return t("{etiqueta} allows at most {maxLength} characters.", { etiqueta, maxLength: (el as HTMLInputElement).maxLength });
  if (v.patternMismatch) return el.title || t("{etiqueta} doesn't have the expected format.", { etiqueta });
  return t("{etiqueta} isn't valid.", { etiqueta });
}
