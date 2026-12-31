import { locale } from "./index";

const LARGOS = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
};
const CORTOS = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  es: ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "sept.", "oct.", "nov.", "dic."],
};

/** Mes (0–11) en el idioma de la persona: «noviembre» · “November”. */
export const mesLargo = (mes: number): string => LARGOS[locale()][mes];

/** Mes (0–11) abreviado: «nov.» · “Nov”. */
export const mesCorto = (mes: number): string => CORTOS[locale()][mes];
