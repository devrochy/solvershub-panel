/**
 * Asistente de primer uso (HU-UX-21, SPEC-41). Lógica pura: pasos, decisiones visuales y su traducción a
 * lo que guarda la API. El estado del recorrido y que esté «completo» los decide el servidor
 * (`/admin/onboarding`); aquí solo se arma lo que el dueño elige con clics.
 */
import { Building2, CalendarCheck, HandCoins, Repeat, ShoppingBag, UserRound, type LucideIcon } from "lucide-react";

import type { IdentitySettings, PrimerosPasos } from "@/lib/api/types";
import type { Franja } from "@/lib/horario-atencion";
import { localized, localizedList, t as texto } from "@/lib/i18n";

export type Recorrido = PrimerosPasos["recorrido"];

/**
 * La bienvenida es la ruta de lanzamiento de 5 estaciones (SPEC-49, HU-UX-25, D-77): 1 Tu negocio (vive en
 * `/bienvenida` y escribe en la identidad del negocio; al salir se crea el agente), 2 Habilidades, 3 Datos del
 * cliente, 4 Datos para probar y 5 Revisar y publicar (el editor a pantalla completa, `/bienvenida/agente/[id]`).
 * Cómo habla y el horario quedan con lo sugerido y se ajustan en Personalizar. Antes fueron 4 (HU-AOS-81), 9
 * (HU-UX-23) y 6 (la APK): el servidor traduce lo guardado al leerlo (HU-AOS-84) y `pasoDeCinco` repite esa
 * traducción por si llega un recorrido con otra escala.
 */
export const TOTAL_PASOS = 5;

export const PASOS = localizedList(() => [
  { id: "negocio", titulo: texto("Tell us about your business"), corto: texto("Your business") },
  { id: "habilidades", titulo: texto("How does your agent collect payment?"), corto: texto("Collections||cobros") },
  { id: "datos-cliente", titulo: texto("What details does your agent ask for?"), corto: texto("Customer details") },
  { id: "conocimiento", titulo: texto("Test data"), corto: texto("Test data") },
  { id: "probar", titulo: texto("Review and publish"), corto: texto("Review and publish") },
] as const);

/** Los pasos que viven en `/bienvenida` (escriben en el negocio); del 2 en adelante va el editor del agente. */
export const PASOS_DEL_NEGOCIO = 1;

/**
 * Lo que guarda el paso 1: los datos del negocio, la identidad del agente y el tono de voz, que en la bienvenida
 * va en «Opciones avanzadas» (HU-UX-27). El tono es del negocio (Configuración › Voz del negocio).
 */
export const PARTES_DEL_PASO_1 = ["negocio", "identidad", "tono"] as const;

export type IdDePaso = (typeof PASOS)[number]["id"] | "identidad" | "tono" | "voz" | "reglas";

/** Los pasos del editor del agente en la bienvenida (estaciones 2 a 5). */
export type PasoDelEditorEnLaBienvenida = Exclude<(typeof PASOS)[number]["id"], "negocio">;

/** Cómo se traduce un paso guardado con 4 (HU-AOS-81) a la escala de 5: «Datos para probar» era el 3. */
export const PASO_DE_4_A_5: Readonly<Record<number, number>> = { 1: 1, 2: 2, 3: 4, 4: 5 };
/** De 9 (HU-UX-23) a 4; de ahí, a 5 con `PASO_DE_4_A_5`. */
const PASO_DE_9_A_4: Readonly<Record<number, number>> = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 2, 6: 2, 7: 3, 8: 4, 9: 4 };

/**
 * El paso del recorrido en la escala de 5 (1 a 5). El servidor ya lo traduce (HU-AOS-84) y manda
 * `total_pasos: 5`; si llega uno guardado con 4 o con 9, se traduce igual que allá.
 */
export function pasoDeCinco(recorrido: Pick<Recorrido, "paso" | "total_pasos">): number {
  const paso = Math.max(Math.trunc(recorrido.paso) || 1, 1);
  if (recorrido.total_pasos === 4) return PASO_DE_4_A_5[Math.min(paso, 4)];
  if (recorrido.total_pasos === 9) return PASO_DE_4_A_5[PASO_DE_9_A_4[Math.min(paso, 9)]];
  return Math.min(paso, TOTAL_PASOS);
}

/** La estación del editor con la que se retoma: antes de la 2 se empieza por la primera que tenga algo que decidir. */
export function pasoDelEditorEnLaBienvenida(recorrido: Pick<Recorrido, "paso" | "total_pasos">): PasoDelEditorEnLaBienvenida {
  const paso = Math.max(pasoDeCinco(recorrido), PASOS_DEL_NEGOCIO + 1);
  return PASOS[paso - 1].id as PasoDelEditorEnLaBienvenida;
}

// --------------------------------------------------------------------------- tipo de negocio

export type TipoDeNegocio = "ventas" | "agenda" | "cobranza" | "suscripciones";

/**
 * Los tipos de agente que la bienvenida ofrece en su primera estación: los 4 de negocio y dos más, Inmobiliaria y
 * Asistente personal. Estos dos aún no tienen chat simulado en el celular ni «Datos para probar» propios, así que
 * las piezas que dependen de `TipoDeNegocio` los tratan como «sin tipo» (ver `tipoDeNegocioDe`).
 */
export type TipoDeAgente = TipoDeNegocio | "inmobiliaria" | "personal";

/** El tipo que viene elegido en la bienvenida, con la etiqueta «Recomendado» (D-SPEC-49-5). */
export const TIPO_RECOMENDADO: TipoDeNegocio = "ventas";

/** El nombre sugerido de la bienvenida para cualquier tipo (D-SPEC-49-6); las ideas salen de la lista del tipo. */
export const NOMBRE_SUGERIDO_DE_LA_BIENVENIDA = "Laura";

export type InfoDelTipo<T extends string = TipoDeNegocio> = {
  id: T;
  titulo: string;
  /** Ayuda corta, de una línea, bajo el título de la tarjeta. */
  ayuda: string;
  icono: LucideIcon;
  /**
   * Frase sugerida para «Cuéntanos en una frase a qué se dedica». Es genérica: nunca un dato inventado del
   * negocio (zona, productos o precios). Se reemplaza al cambiar de tipo solo si el dueño no la editó.
   */
  frase: string;
  /** Tipo de contenido del paso «Qué sabe» (`CONTENIDO` de primeros-pasos). */
  contenido: "catalogo" | "servicios" | "cartera" | null;
  nombres: string[];
};

export const TIPOS_DE_NEGOCIO: InfoDelTipo[] = localizedList(() => [
  {
    id: "ventas",
    titulo: texto("I sell products"),
    ayuda: texto("Quotes and takes the order."),
    icono: ShoppingBag,
    frase: texto("We sell our products on WhatsApp and take orders for pickup or delivery."),
    contenido: "catalogo",
    nombres: ["Sofía", "Vera", "Mateo"],
  },
  {
    id: "agenda",
    titulo: texto("I book appointments"),
    ayuda: texto("Offers times and books."),
    icono: CalendarCheck,
    frase: texto("We work by appointment, and we book, change or cancel appointments on WhatsApp."),
    contenido: "servicios",
    nombres: ["Tomás", "Luna", "Dani"],
  },
  {
    id: "cobranza",
    titulo: texto("I collect debts"),
    ayuda: texto("Reminds about payments and promises."),
    icono: HandCoins,
    frase: texto("We lend to our customers and remind them of their payments on WhatsApp."),
    contenido: "cartera",
    nombres: ["Clara", texto("Collections||cobros"), "Nico"],
  },
  {
    id: "suscripciones",
    titulo: texto("I sell and manage plans"),
    ayuda: texto("Signs up plans and provides support."),
    icono: Repeat,
    frase: texto("We offer plans with recurring payments and support our subscribers on WhatsApp."),
    contenido: null,
    nombres: ["Alma", texto("Plans"), "Leo"],
  },
]);

/** Los 6 tipos que ofrece la bienvenida, en el orden del selector. */
export const TIPOS_DE_AGENTE: InfoDelTipo<TipoDeAgente>[] = localizedList(() => [
  ...TIPOS_DE_NEGOCIO,
  {
    id: "inmobiliaria",
    titulo: texto("I sell or rent properties"),
    ayuda: texto("Searches your inventory and coordinates visits."),
    icono: Building2,
    frase: texto("We sell and rent properties and coordinate visits with interested people on WhatsApp."),
    contenido: null,
    nombres: ["Valentina", "Camila", "Andrés"],
  },
  {
    id: "personal",
    titulo: texto("Personal assistant"),
    ayuda: texto("Your calendar, your payments and your reminders."),
    icono: UserRound,
    frase: texto("It's my personal assistant: it helps me with my calendar, payments and reminders on WhatsApp."),
    contenido: null,
    nombres: ["Alma", "Nora", "Max"],
  },
]);

/** El tipo de agente en su versión de negocio (para el chat simulado y los datos de prueba), o `null` si no es uno de los 4. */
export function tipoDeNegocioDe(tipo: TipoDeAgente | null | undefined): TipoDeNegocio | null {
  return TIPOS_DE_NEGOCIO.find((t) => t.id === tipo)?.id ?? null;
}

/** Las preguntas de la estación 1 de la bienvenida. */
export type PreguntaDeLaBienvenida = "tipo" | "nombre" | "negocio";

/**
 * El guion de la estación 1 según el tipo elegido: siempre empieza por el tipo. Un asistente personal es de una sola
 * persona, así que no pregunta el nombre del negocio (queda el del alta); los demás preguntan nombre y negocio.
 */
export function guionDeLaBienvenida(tipo: TipoDeAgente | null): readonly PreguntaDeLaBienvenida[] {
  return tipo === "personal" ? ["tipo", "nombre"] : ["tipo", "nombre", "negocio"];
}

/** Ideas de nombre de la bienvenida: «Laura» primero y luego las del tipo, sin nombres de función. */
export function ideasDeLaBienvenida(tipo: TipoDeAgente | null, cuantas = 4): string[] {
  const funciones = new Set([texto("Scheduling"), texto("Collections||cobros"), texto("Plans")]);
  const delTipo = TIPOS_DE_AGENTE.find((t) => t.id === tipo)?.nombres ?? [];
  return [...new Set([NOMBRE_SUGERIDO_DE_LA_BIENVENIDA, ...delTipo])].filter((n) => !funciones.has(n)).slice(0, cuantas);
}

/** La frase sugerida del tipo (vacía si no hay tipo). */
export function fraseDelTipo(tipo: TipoDeAgente | null): string {
  return TIPOS_DE_AGENTE.find((t) => t.id === tipo)?.frase ?? "";
}

/**
 * Elige un tipo de negocio. La frase sigue al tipo mientras el dueño no la haya editado (vacía o igual a la
 * sugerida del tipo anterior); lo escrito por él se respeta.
 */
export function conTipo(estado: EstadoDelAsistente, tipo: TipoDeAgente): EstadoDelAsistente {
  const sinEditar = estado.descripcion.trim() === "" || estado.descripcion === fraseDelTipo(estado.tipo);
  return { ...estado, tipo, descripcion: sinEditar ? fraseDelTipo(tipo) : estado.descripcion };
}

/** El estado con lo recomendado por SolversHub en la estación 1 (tipo, nombre y frase), sin tocar el negocio. */
export function conLoRecomendado(estado: EstadoDelAsistente, tipo: TipoDeAgente = TIPO_RECOMENDADO): EstadoDelAsistente {
  return { ...estado, tipo, nombreDelAgente: NOMBRE_SUGERIDO_DE_LA_BIENVENIDA, descripcion: fraseDelTipo(tipo) };
}

// --------------------------------------------------------------------------------------- voz

export type Tono = "cercano" | "formal" | "neutral" | "informal";
export type Emojis = "none" | "sparse" | "free";
export type Largo = "cortas" | "normal" | "detalladas";

export const TONOS: { id: Tono; titulo: string; muestra: string }[] = localizedList(() => [
  { id: "cercano", titulo: texto("Friendly"), muestra: texto("Hi! Tell me, how can I help?") },
  { id: "formal", titulo: texto("Professional"), muestra: texto("Good afternoon. How may I help you?") },
  { id: "neutral", titulo: texto("Direct"), muestra: texto("Hello. Tell me what you need.") },
  { id: "informal", titulo: texto("Relaxed"), muestra: texto("Hey! What can I do for you?") },
]);

export const EMOJIS: { id: Emojis; titulo: string }[] = localizedList(() => [
  { id: "none", titulo: texto("None") },
  { id: "sparse", titulo: texto("A few") },
  { id: "free", titulo: texto("Lots") },
]);

export const LARGOS: { id: Largo; titulo: string; ayuda: string; caracteres: number }[] = localizedList(() => [
  { id: "cortas", titulo: texto("Short"), ayuda: texto("Direct, made for phones."), caracteres: 300 },
  { id: "normal", titulo: texto("Normal||normales"), ayuda: texto("The usual."), caracteres: 500 },
  { id: "detalladas", titulo: texto("Detailed"), ayuda: texto("They explain in more detail."), caracteres: 900 },
]);

export const CALIDEZ_MIN = 0;
export const CALIDEZ_MAX = 5;
export const CALIDEZ_ETIQUETAS = localizedList(() => [texto("Curt"), texto("Understated"), texto("Reserved"), texto("Kind"), texto("Warm"), texto("Very warm")] as const);

/**
 * Frase de ejemplo para la burbuja de voz. Es texto fijo según tono, calidez, emojis y largo: no llama
 * a ningún modelo, así cambia al instante y no cuesta nada.
 */
export function muestraDeVoz(
  voz: { tono: Tono; calidez: number; emojis: Emojis; largo: Largo },
  nombreDelAgente: string,
  negocio: string,
): string {
  const quien = nombreDelAgente.trim() || texto("your assistant");
  const donde = negocio.trim();
  const saludo: Record<Tono, string> = {
    cercano: texto("Hello!"),
    formal: texto("Good afternoon."),
    neutral: texto("Hello."),
    informal: texto("Hey!"),
  };
  const ofrece: Record<Tono, string> = {
    cercano: texto("How can I help you today?"),
    formal: texto("How may I help you?"),
    neutral: texto("What do you need?"),
    informal: texto("What can I do for you?"),
  };
  const presenta =
    voz.tono === "formal" || voz.tono === "neutral"
      ? (donde ? texto("You're speaking with {quien} from {donde}.", { quien, donde }) : texto("You're speaking with {quien}.", { quien }))
      : (donde ? texto("I'm {quien} from {donde}.", { quien, donde }) : texto("I'm {quien}.", { quien }));
  const calidez: Record<number, string> = {
    0: texto("Let's get to the point."),
    1: texto("Sure."),
    2: texto("I understand."),
    3: texto("Sure, I'll help you."),
    4: texto("Happy to help, tell me."),
    5: texto("I love being able to help you!"),
  };
  const detalle =
    voz.largo === "detalladas"
      ? texto("I can tell you the details, prices and hours, and get everything ready right here.")
      : "";
  const emoji = voz.emojis === "none" ? "" : voz.emojis === "free" ? " 😊✨" : " 🙂";
  const partes =
    voz.largo === "cortas"
      ? [saludo[voz.tono], calidez[voz.calidez] ?? "", ofrece[voz.tono]]
      : [saludo[voz.tono], presenta, calidez[voz.calidez] ?? "", detalle, ofrece[voz.tono]];
  return `${partes.filter(Boolean).join(" ")}${emoji}`;
}

// ------------------------------------------------------------------------- horario y reglas

/** Horario del comercio por clics: días activos más un bloque de horas. */
export type BloqueDeHoras = "manana" | "tarde" | "jornada" | "todo";

export const BLOQUES_DE_HORAS: { id: BloqueDeHoras; titulo: string; desde: string; hasta: string }[] = localizedList(() => [
  { id: "manana", titulo: texto("Morning"), desde: "08:00", hasta: "12:00" },
  { id: "tarde", titulo: texto("Afternoon"), desde: "13:00", hasta: "18:00" },
  { id: "jornada", titulo: texto("Full day"), desde: "08:00", hasta: "18:00" },
  { id: "todo", titulo: texto("24 hours"), desde: "00:00", hasta: "23:59" },
]);

export const DIAS = localizedList(() => [texto("Mon"), texto("Tue"), texto("Wed"), texto("Thu"), texto("Fri"), texto("Sat"), texto("Sun")] as const);

export type PresetDeDias = { id: string; titulo: string; dias: number[] };

export const PRESETS_DE_DIAS: PresetDeDias[] = localizedList(() => [
  { id: "semana", titulo: texto("Monday to Friday"), dias: [0, 1, 2, 3, 4] },
  { id: "semana-sabado", titulo: texto("Monday to Saturday"), dias: [0, 1, 2, 3, 4, 5] },
  { id: "todos", titulo: texto("Every day"), dias: [0, 1, 2, 3, 4, 5, 6] },
]);

export type HorarioElegido = { dias: number[]; bloque: BloqueDeHoras | null };

export const HORARIO_INICIAL: HorarioElegido = { dias: [0, 1, 2, 3, 4], bloque: "jornada" };

/** Franjas de la API (`business_ranges`) para lo elegido; vacío = sin horario definido. */
export function franjasDeHorario(horario: HorarioElegido): Franja[] {
  const bloque = BLOQUES_DE_HORAS.find((b) => b.id === horario.bloque);
  if (!bloque) return [];
  return [...new Set(horario.dias)]
    .filter((d) => d >= 0 && d <= 6)
    .sort((a, b) => a - b)
    .map((day) => ({ day, from: bloque.desde, to: bloque.hasta }));
}

/**
 * Lo elegido a partir de las franjas guardadas, para retomar. Solo reconoce lo que el asistente
 * puede generar (un mismo bloque en varios días); un horario a medida se deja como «sin elegir».
 */
export function horarioDeFranjas(franjas: Record<string, unknown>[]): HorarioElegido | null {
  if (franjas.length === 0) return null;
  const primera = franjas[0];
  const bloque = BLOQUES_DE_HORAS.find((b) => b.desde === primera.from && b.hasta === primera.to);
  if (!bloque) return null;
  if (!franjas.every((f) => f.from === bloque.desde && f.to === bloque.hasta)) return null;
  return { dias: franjas.map((f) => Number(f.day)).filter((d) => d >= 0 && d <= 6), bloque: bloque.id };
}

/** «Lunes a viernes, 8:00 a 18:00» para la tarjeta del agente y el resumen. */
export function resumenDeHorario(horario: HorarioElegido): string {
  const bloque = BLOQUES_DE_HORAS.find((b) => b.id === horario.bloque);
  const dias = [...new Set(horario.dias)].sort((a, b) => a - b);
  if (!bloque || dias.length === 0) return "";
  const hora = (h: string) => (h === "23:59" ? "24:00" : String(Number(h.slice(0, 2))) + ":" + h.slice(3));
  const preset = PRESETS_DE_DIAS.find((p) => p.dias.length === dias.length && p.dias.every((d, i) => d === dias[i]));
  const cuando = preset
    ? preset.titulo
    : dias.length === 1
      ? DIAS[dias[0]]
      : dias.map((d) => DIAS[d]).join(", ");
  return bloque.id === "todo" ? texto("{cuando}, 24 hours a day", { cuando }) : texto("{cuando}, {desde} to {hasta}", { cuando, desde: hora(bloque.desde), hasta: hora(bloque.hasta) });
}

export type MotivoDeEscalar = "molesto" | "persona" | "reclamo" | "pago" | "grande";

/**
 * Cuándo pasa a una persona: cada chip suma palabras que el cliente suele escribir. `palabras` y las frases
 * prohibidas son configuración del agente (idioma de sus clientes), no textos de la interfaz: no se traducen.
 */
export const MOTIVOS_DE_ESCALAR: { id: MotivoDeEscalar; titulo: string; palabras: string[] }[] = localizedList(() => [
  { id: "molesto", titulo: texto("Upset customer"), palabras: ["molesto", "enojado", "indignado", "pésimo servicio"] },
  { id: "persona", titulo: texto("Asks to talk to someone"), palabras: ["asesor", "humano", "persona", "hablar con alguien"] },
  { id: "reclamo", titulo: texto("Complaints"), palabras: ["reclamo", "queja", "devolución", "garantía"] },
  { id: "pago", titulo: texto("Payment problems"), palabras: ["me cobraron", "cobro doble", "pago no llegó", "reembolso"] },
  { id: "grande", titulo: texto("Large orders"), palabras: ["al por mayor", "mayorista", "pedido grande", "cotización grande"] },
]);

export const FRASES_SUGERIDAS_PROHIBIDAS = localizedList(() => [
  "garantizado",
  "100% seguro",
  "gratis",
  "sin falta",
  "te lo prometo",
] as const);

export const MAX_PROHIBIDAS = 12;
export const FRASE_MAX = 60;

/** Normaliza lo que el dueño escribe como frase prohibida: sin espacios de más, sin vacíos ni repetidas. */
export function agregarFrase(actuales: string[], nueva: string): string[] {
  const limpia = nueva.trim().replace(/\s+/g, " ").slice(0, FRASE_MAX);
  if (!limpia || actuales.length >= MAX_PROHIBIDAS) return actuales;
  if (actuales.some((f) => f.toLowerCase() === limpia.toLowerCase())) return actuales;
  return [...actuales, limpia];
}

/** Palabras para la API a partir de los motivos elegidos (sin repetidas, en orden). */
export function palabrasDeEscalar(motivos: MotivoDeEscalar[]): string[] {
  const palabras = MOTIVOS_DE_ESCALAR.filter((m) => motivos.includes(m.id)).flatMap((m) => m.palabras);
  return [...new Set(palabras)];
}

/** Motivos que ya cubren las palabras guardadas (un motivo cuenta si están todas sus palabras). */
export function motivosDePalabras(palabras: string[]): MotivoDeEscalar[] {
  const guardadas = new Set(palabras.map((p) => p.toLowerCase()));
  return MOTIVOS_DE_ESCALAR.filter((m) => m.palabras.every((p) => guardadas.has(p.toLowerCase()))).map((m) => m.id);
}

// ------------------------------------------------------------------------------- el estado

export type EstadoDelAsistente = {
  tipo: TipoDeAgente | null;
  negocio: string;
  descripcion: string;
  nombreDelAgente: string;
  tono: Tono;
  calidez: number;
  emojis: Emojis;
  largo: Largo;
  horario: HorarioElegido | null;
  motivos: MotivoDeEscalar[];
  prohibidas: string[];
};

/** Llega con lo recomendado por SolversHub (HU-UX-25): «Vendo productos», «Laura» y la frase del tipo. */
export const ESTADO_INICIAL: EstadoDelAsistente = localized(() => ({
  tipo: TIPO_RECOMENDADO,
  negocio: "",
  descripcion: TIPOS_DE_NEGOCIO.find((t) => t.id === TIPO_RECOMENDADO)?.frase ?? "",
  nombreDelAgente: NOMBRE_SUGERIDO_DE_LA_BIENVENIDA,
  tono: "cercano",
  calidez: 4,
  emojis: "sparse",
  largo: "normal",
  horario: HORARIO_INICIAL,
  motivos: ["persona", "molesto"],
  prohibidas: ["garantizado"],
}));

export const DESCRIPCION_MIN = 10;
export const DESCRIPCION_MAX = 600;
export const NOMBRE_AGENTE_MAX = 60;

/** Mensaje de error del paso, o `undefined` si se puede avanzar. Los pasos de la 3 a la 6 no bloquean aquí. */
export function errorDelPaso(id: IdDePaso, estado: EstadoDelAsistente): string | undefined {
  if (id === "negocio") {
    if (!estado.tipo) return texto("Select the agent type.");
    if (!estado.negocio.trim()) return texto("Enter your business name.");
    if (estado.descripcion.trim().length < DESCRIPCION_MIN) {
      return texto("Tell us in one sentence what your business does.");
    }
    if (estado.descripcion.trim().length > DESCRIPCION_MAX) return texto("{DESCRIPCION_MAX} characters max.", { DESCRIPCION_MAX });
  }
  if (id === "identidad") {
    if (!estado.nombreDelAgente.trim()) return texto("Give your agent a name.");
    if (estado.nombreDelAgente.trim().length > NOMBRE_AGENTE_MAX) return texto("{NOMBRE_AGENTE_MAX} characters max.", { NOMBRE_AGENTE_MAX });
  }
  if (id === "reglas" && estado.horario && franjasDeHorario(estado.horario).length === 0) {
    return texto("Choose at least one day for the schedule.");
  }
  return undefined;
}

/** Tipo de negocio → clave de plantilla de agente (SPEC-39). */
export function plantillaDe(tipo: TipoDeAgente): string {
  return tipo;
}

/**
 * Respuestas de `POST /admin/agents/from-script` según lo elegido. Ventas ya no pregunta qué vende
 * (SPEC-43, HU-COM-17): toma pedidos de productos, y los planes son del agente de Suscripciones.
 */
export function respuestasDeCreacion(estado: EstadoDelAsistente): Record<string, string> {
  return { largo_respuesta: estado.largo };
}

/**
 * Cambios que el asistente guarda en Configuración › Identidad. El servidor une esto con lo que ya
 * hay (`PUT /settings/identity` reemplaza todo) y siempre deja el horario como informativo: el agente
 * responde 24/7 y el horario es el de atención de tu equipo.
 */
export type CambiosDeIdentidad = Partial<
  Pick<
    IdentitySettings,
    | "assistant_name"
    | "business_description"
    | "persona_tone"
    | "persona_warmth"
    | "persona_emojis"
    | "persona_max_length"
    | "persona_forbidden"
    | "escalation_keywords"
    | "business_ranges"
    | "business_hours_mode"
  >
>;

export function cambiosDelPaso(id: IdDePaso, estado: EstadoDelAsistente): CambiosDeIdentidad {
  if (id === "negocio") {
    return {
      business_description: [estado.negocio.trim(), estado.descripcion.trim()].filter(Boolean).join(". "),
    };
  }
  if (id === "identidad") {
    return { assistant_name: estado.nombreDelAgente.trim() };
  }
  if (id === "tono") {
    // Solo el tono: la calidez, los emojis y el largo de la identidad no se tocan desde la estación 1.
    return { persona_tone: estado.tono };
  }
  if (id === "voz") {
    const largo = LARGOS.find((l) => l.id === estado.largo) ?? LARGOS[1];
    return {
      persona_tone: estado.tono,
      persona_warmth: Math.min(Math.max(estado.calidez, CALIDEZ_MIN), CALIDEZ_MAX),
      persona_emojis: estado.emojis,
      persona_max_length: largo.caracteres,
    };
  }
  if (id === "reglas") {
    return {
      business_ranges: estado.horario ? franjasDeHorario(estado.horario) : [],
      business_hours_mode: "informativo",
      escalation_keywords: palabrasDeEscalar(estado.motivos),
      persona_forbidden: estado.prohibidas,
    };
  }
  return {};
}

/** Estado inicial a partir de lo ya guardado en Identidad, para retomar el recorrido donde se quedó. */
export function estadoDesdeIdentidad(identidad: IdentitySettings, base: EstadoDelAsistente = ESTADO_INICIAL): EstadoDelAsistente {
  const tono = TONOS.find((t) => t.id === identidad.persona_tone)?.id ?? base.tono;
  const emojis = EMOJIS.find((e) => e.id === identidad.persona_emojis)?.id ?? base.emojis;
  const largo = LARGOS.find((l) => l.caracteres === identidad.persona_max_length)?.id ?? base.largo;
  const horario = horarioDeFranjas(identidad.business_ranges) ?? (identidad.business_ranges.length ? null : base.horario);
  const motivos = identidad.escalation_keywords.length ? motivosDePalabras(identidad.escalation_keywords) : base.motivos;
  return {
    ...base,
    nombreDelAgente: identidad.assistant_name?.trim() && identidad.assistant_name !== "Asistente" ? identidad.assistant_name : base.nombreDelAgente,
    descripcion: identidad.business_description?.trim() ? identidad.business_description : base.descripcion,
    tono,
    emojis,
    largo,
    calidez: identidad.persona_warmth >= CALIDEZ_MIN && identidad.persona_warmth <= CALIDEZ_MAX ? identidad.persona_warmth : base.calidez,
    horario,
    motivos,
    prohibidas: identidad.persona_forbidden.length ? identidad.persona_forbidden : base.prohibidas,
  };
}

// ------------------------------------------------------------------------ aviso y progreso

/** Estaciones que faltan para terminar (de 5), para el texto del aviso. */
export function pasosQueFaltan(recorrido: Recorrido): number {
  if (recorrido.estado === "completo" || !recorrido.aplica) return 0;
  return Math.max(TOTAL_PASOS - Math.max(pasoDeCinco(recorrido) - 1, 0), 1);
}

/** El aviso persistente cuenta las estaciones que faltan de 5. */
export function textoDelAviso(recorrido: Recorrido): string {
  const faltan = pasosQueFaltan(recorrido);
  return faltan === 1
    ? texto("Your agent isn't ready to reply yet. 1 of {TOTAL_PASOS} steps left.", { TOTAL_PASOS })
    : texto("Your agent isn't ready to reply yet. {faltan} of {TOTAL_PASOS} steps left.", { faltan, TOTAL_PASOS });
}

export function textoDeAvance(paso: number): string {
  return texto("Step {paso} of {TOTAL_PASOS}", { paso, TOTAL_PASOS });
}

/** «Seguir después» (HU-UX-25): la confirmación dice qué pasa y que lo hecho no se pierde. */
export function textosDeSeguirDespues(nombreDelAgente: string): { titulo: string; detalle: string } {
  return {
    titulo: texto("{nombreDelAgente} won't reply until you finish.", { nombreDelAgente: nombreDelAgente.trim() || texto("Your agent") }),
    detalle: texto("Your progress is saved and you can pick up here from Home."),
  };
}

/** Texto del botón del aviso: retomar si ya había empezado, empezar si no. */
export function accionDelAviso(recorrido: Recorrido): string {
  return recorrido.paso > 1 || recorrido.estado === "en_curso" ? texto("Continue") : texto("Get started");
}

// ---------------------------------------------------------------------------- dejar listo

export type SubPaso = { clave: "conexion" | "publicar" | "activar"; estado: "hecho" | "ya_estaba" | "pendiente_de_revision" };

export const ETIQUETAS_DE_SUBPASO: Record<SubPaso["clave"], string> = localized(() => ({
  conexion: texto("Set up a test chat"),
  publicar: texto("Publish your agent there"),
  activar: texto("Leave it active"),
}));

/** Frases sugeridas para el chat de prueba, según el tipo de negocio. */
export const FRASES_DE_PRUEBA: Record<TipoDeNegocio, string[]> = localized(() => ({
  ventas: [texto("Hi, what do you sell?"), texto("How much is it and how can I pay?"), texto("I want to place an order")],
  agenda: [texto("Hi, I want to book an appointment"), texto("What times do you have available?"), texto("I need to cancel my appointment")],
  cobranza: [texto("Hi, how much do I owe?"), texto("I can't pay this week"), texto("How do I pay my installment?")],
  suscripciones: [texto("Hi, what plans do you have?"), texto("I want to change my plan"), texto("When is my next charge?")],
}));
