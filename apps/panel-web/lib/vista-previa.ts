/**
 * Conversaciones de ejemplo de la vista previa en WhatsApp del recorrido del agente (HU-UX-22, SPEC-47).
 *
 * Son textos fijos armados con lo que el dueño decide en cada paso: no llaman a un modelo ni consumen
 * créditos. Nunca inventan precios ni horarios: lo que no viene de la configuración se dice sin cifras.
 * Solo el paso «Pruébalo» habla con el agente real. La ruta de lanzamiento (HU-UX-24) suma un chat
 * simulado por estación y tipo, al final del archivo.
 */

import { muestraDeVoz, type Emojis, type Largo, type TipoDeNegocio, type Tono } from "@/lib/onboarding";

/** Los tipos con chat simulado: los 4 de negocio y, sin catálogo de prueba, Inmobiliaria y el asistente Personal. */
export type TipoDeChat = TipoDeNegocio | "inmobiliaria" | "personal";

const TIPOS_DE_CHAT: readonly TipoDeChat[] = ["ventas", "agenda", "cobranza", "suscripciones", "inmobiliaria", "personal"];

/** El tipo de chat de una clave de plantilla, o `null` si no tiene chat simulado. */
export function tipoDeChatDe(key: string | null | undefined): TipoDeChat | null {
  return TIPOS_DE_CHAT.find((t) => t === key) ?? null;
}
import { numeroDeEstacion, tituloDeEstacion, type EstacionDeLaRuta } from "@/lib/ruta-de-lanzamiento";
import { localized, t as i18nT } from "@/lib/i18n";

/** Una fila de una tarjeta de lista del chat: el nombre y su detalle tal como lo cargó el dueño. */
export type FilaDeTarjeta = { nombre: string; detalle?: string | null };

export type MensajeDeVistaPrevia =
  | { tipo: "cliente"; texto: string }
  | { tipo: "agente"; texto: string }
  | { tipo: "etapa"; texto: string }
  /** Tarjeta de un producto, servicio o plan cargado; el detalle (precio incluido) sale de lo cargado. */
  | { tipo: "tarjeta"; texto: string; filas: readonly FilaDeTarjeta[] };

export type VozDeVistaPrevia = { tono: Tono; calidez: number; emojis: Emojis; largo: Largo };

/** Lo que responde cuando no puede hacer algo: pasa a una persona, como en el runtime. */
export const RESPUESTA_SIN_HABILIDAD = () => i18nT("I can't sort that out here. I'll hand you off to someone on the team.");

/** Primer intercambio con la voz elegida: el saludo del cliente y la muestra de voz. */
export function conversacionDeVoz(voz: VozDeVistaPrevia, nombreDelAgente: string, negocio: string): MensajeDeVistaPrevia[] {
  return [
    { tipo: "cliente", texto: i18nT("Hi there") },
    { tipo: "agente", texto: muestraDeVoz(voz, nombreDelAgente, negocio) },
  ];
}

export type HabilidadDeVistaPrevia = {
  id: string;
  titulo: string;
  activa: boolean;
  /** Frases de clientes que la disparan; la primera es la que se muestra en el teléfono. */
  frases: readonly string[];
};

/**
 * Una frase de cliente y lo que haría el agente con ella: si el superpoder está activo, dice que lo
 * resuelve (sin cifras inventadas); si está apagado, pasa a una persona.
 */
export function conversacionDeHabilidad(habilidad: HabilidadDeVistaPrevia, frase?: string): MensajeDeVistaPrevia[] {
  const texto = (frase ?? habilidad.frases[0] ?? habilidad.titulo).trim();
  return [
    { tipo: "cliente", texto },
    {
      tipo: "agente",
      texto: habilidad.activa ? i18nT("Sure, I'll help you with that: {minusculaInicial}.", { minusculaInicial: minusculaInicial(habilidad.titulo) }) : RESPUESTA_SIN_HABILIDAD(),
    },
  ];
}

export type EtapaDeVistaPrevia = { nombre: string; proposito: string };

/** El recorrido de una conversación por las etapas del flujo: una marca por etapa y lo que hace en ella. */
export function conversacionDeFlujo(etapas: readonly EtapaDeVistaPrevia[]): MensajeDeVistaPrevia[] {
  return etapas.flatMap((etapa, i) => {
    const nombre = etapa.nombre.trim() || i18nT("Stage {i}", { i: i + 1 });
    const proposito = etapa.proposito.trim();
    const marca: MensajeDeVistaPrevia = { tipo: "etapa", texto: `${i + 1} · ${nombre}` };
    return proposito ? [marca, { tipo: "agente", texto: proposito }] : [marca];
  });
}

/** Los últimos mensajes que caben en la hoja inferior del móvil, sin cortar una etapa de su texto. */
export function ultimosMensajes(mensajes: readonly MensajeDeVistaPrevia[], cuantos = 2): MensajeDeVistaPrevia[] {
  const burbujas = mensajes.filter((m) => m.tipo !== "etapa");
  return burbujas.slice(-cuantos);
}

function minusculaInicial(texto: string): string {
  const t = texto.trim();
  return t ? t.charAt(0).toLocaleLowerCase("es-CO") + t.slice(1) : t;
}

// ------------------------------------------------------------------ chat simulado por estación

/*
 * Chat de vista previa de la «Ruta de lanzamiento» (HU-UX-24, D-SPEC-49-4). En cada estación el
 * teléfono ofrece mensajes de prueba según el tipo de agente y responde con textos fijos: sin modelo,
 * sin red y sin créditos. La regla de cifras manda: en las estaciones 1 a 3 ninguna respuesta lleva
 * un número; desde la 4 solo aparecen los nombres y detalles (precio incluido) que el dueño cargó.
 * El guion se inspira en el tablero `ChatTelefono` del diseño, sin sus direcciones, cifras ni pedidos.
 */

/** Lo cargado en «Datos para probar» (`RegistroDePrueba`): `tipo` es el `kind` (`producto`, `tipo`, `cliente`, `plan`). */
export type CargadoDeVistaPrevia = { tipo: string; nombre: string; detalle?: string | null };

export type SugerenciaDePrueba = { id: string; texto: string };

/** Una frase propia del dueño para un superpoder (HU-UX-28): se prueba en el celular de la estación 2. */
export type FrasePropiaDePrueba = { texto: string; superpoder: string };

/** Hasta cuántas frases propias se ofrecen como prueba en el celular, las últimas agregadas primero. */
export const MAX_FRASES_PROPIAS_DE_PRUEBA = 2;

/**
 * Las frases propias como pruebas del celular (HU-UX-28): las últimas agregadas, sin repetir las del guion de la
 * estación. Su id lleva el prefijo `propia:` y la respuesta la da `respuestaAFrasePropia`.
 */
export function pruebasDeFrasesPropias(
  propias: readonly FrasePropiaDePrueba[],
  delGuion: readonly SugerenciaDePrueba[] = [],
): (SugerenciaDePrueba & { superpoder: string })[] {
  const vistas = new Set(delGuion.map((s) => s.texto.trim().toLocaleLowerCase("es-CO")));
  const salida: (SugerenciaDePrueba & { superpoder: string })[] = [];
  for (const f of [...propias].reverse()) {
    const clave = f.texto.trim().toLocaleLowerCase("es-CO");
    if (!clave || vistas.has(clave)) continue;
    vistas.add(clave);
    salida.push({ id: `propia:${clave}`, texto: f.texto.trim(), superpoder: f.superpoder });
    if (salida.length === MAX_FRASES_PROPIAS_DE_PRUEBA) break;
  }
  return salida;
}

/** La respuesta fija a una frase propia: el agente la reconoce como el superpoder al que se sumó. */
export function respuestaAFrasePropia(superpoder: string): MensajeDeVistaPrevia[] {
  return [{ tipo: "agente", texto: i18nT("Sure, I can help with that. I handle it with “{superpoder}”.", { superpoder }) }];
}

/** Las respuestas posibles del guion; cada sugerencia apunta a una. */
type Respuesta =
  | "quien"
  | "que-hace"
  | "donde"
  | "pedido"
  | "pagos"
  | "encargo"
  | "domicilio"
  | "recoger"
  | "catalogo"
  | "precio"
  | "agendar"
  | "cambiar"
  | "horarios"
  | "nombre-cita"
  | "otro-dia"
  | "pagar"
  | "plazo"
  | "ya-pague"
  | "saldo"
  | "planes"
  | "cambiar-plan"
  | "inmuebles"
  | "visita"
  | "arriendo"
  | "recordatorio"
  | "mi-agenda"
  | "mis-pagos"
  | "persona";

type Guion = Record<"inicio" | "habilidades" | "datos-cliente" | "datos-probar" | "revisar", readonly [string, Respuesta][]>;

/** Los mensajes de prueba de cada estación, por tipo. La estación 4 suma los que salen de lo cargado. */
const GUIONES: Record<TipoDeChat, Guion> = localized(() => ({
  ventas: {
    inicio: [[i18nT("Who are you?"), "quien"], [i18nT("What do you sell?"), "que-hace"], [i18nT("Where are you?"), "donde"]],
    habilidades: [[i18nT("I want to place an order"), "pedido"], [i18nT("How can I pay?"), "pagos"], [i18nT("An order for Saturday"), "encargo"]],
    "datos-cliente": [[i18nT("I want a delivery"), "domicilio"], [i18nT("I'll pick it up"), "recoger"]],
    "datos-probar": [[i18nT("What do you have today?"), "catalogo"]],
    revisar: [[i18nT("I want to place an order"), "pedido"], [i18nT("How can I pay?"), "pagos"], [i18nT("I want to talk to a person"), "persona"]],
  },
  agenda: {
    inicio: [[i18nT("Who are you?"), "quien"], [i18nT("Where are you?"), "donde"], [i18nT("What days are you open?"), "horarios"]],
    habilidades: [[i18nT("I want to book an appointment"), "agendar"], [i18nT("I need to change my appointment"), "cambiar"], [i18nT("How can I pay?"), "pagos"]],
    "datos-cliente": [[i18nT("I want to book an appointment"), "nombre-cita"], [i18nT("I want another day"), "otro-dia"]],
    "datos-probar": [[i18nT("What services do you have?"), "catalogo"]],
    revisar: [[i18nT("I want to book an appointment"), "agendar"], [i18nT("I need to change my appointment"), "cambiar"], [i18nT("I want to talk to a person"), "persona"]],
  },
  cobranza: {
    inicio: [[i18nT("Who's writing to me?"), "quien"], [i18nT("Where can I pay?"), "donde"]],
    habilidades: [[i18nT("I want to pay now"), "pagar"], [i18nT("I need more time"), "plazo"], [i18nT("I already paid"), "ya-pague"]],
    "datos-cliente": [[i18nT("How much do I owe?"), "saldo"], [i18nT("I already paid"), "ya-pague"]],
    "datos-probar": [[i18nT("What's my account statement?"), "catalogo"]],
    revisar: [[i18nT("I need more time"), "plazo"], [i18nT("I want to pay now"), "pagar"], [i18nT("I want to talk to a person"), "persona"]],
  },
  suscripciones: {
    inicio: [[i18nT("Who are you?"), "quien"], [i18nT("Where are you?"), "donde"]],
    habilidades: [[i18nT("I want a plan"), "planes"], [i18nT("How can I pay?"), "pagos"], [i18nT("I want to change my plan"), "cambiar-plan"]],
    "datos-cliente": [[i18nT("I want a plan"), "planes"], [i18nT("I want to change my plan"), "cambiar-plan"]],
    "datos-probar": [[i18nT("What plans do you have?"), "catalogo"]],
    revisar: [[i18nT("I want to change my plan"), "cambiar-plan"], [i18nT("How can I pay?"), "pagos"], [i18nT("I want to talk to a person"), "persona"]],
  },
  inmobiliaria: {
    inicio: [[i18nT("Who are you?"), "quien"], [i18nT("Where are you?"), "donde"]],
    habilidades: [[i18nT("I'm looking for an apartment"), "inmuebles"], [i18nT("I want to book a viewing"), "visita"], [i18nT("Is it available for rent?"), "arriendo"]],
    "datos-cliente": [[i18nT("I want to book a viewing"), "visita"], [i18nT("I'm looking for an apartment"), "inmuebles"]],
    "datos-probar": [[i18nT("What properties do you have?"), "catalogo"]],
    revisar: [[i18nT("I'm looking for an apartment"), "inmuebles"], [i18nT("I want to book a viewing"), "visita"], [i18nT("I want to talk to a person"), "persona"]],
  },
  personal: {
    inicio: [[i18nT("Who are you?"), "quien"], [i18nT("What can you do for me?"), "que-hace"]],
    habilidades: [[i18nT("Remind me to call the doctor"), "recordatorio"], [i18nT("What do I have tomorrow?"), "mi-agenda"], [i18nT("What payments do I have pending?"), "mis-pagos"]],
    "datos-cliente": [[i18nT("Remind me to call the doctor"), "recordatorio"], [i18nT("What do I have tomorrow?"), "mi-agenda"]],
    "datos-probar": [[i18nT("What do I have tomorrow?"), "mi-agenda"]],
    revisar: [[i18nT("Remind me to call the doctor"), "recordatorio"], [i18nT("What payments do I have pending?"), "mis-pagos"], [i18nT("What do I have tomorrow?"), "mi-agenda"]],
  },
}));

/** El `kind` de lo cargado que muestra cada tipo en su catálogo de prueba. */
const KIND_DEL_TIPO: Record<TipoDeChat, string> = {
  ventas: "producto",
  agenda: "tipo",
  cobranza: "cliente",
  suscripciones: "plan",
  inmobiliaria: "inmueble",
  personal: "",
};

function claveDelGuion(estacion: EstacionDeLaRuta): keyof Guion {
  return estacion === "negocio" || estacion === "tipo" ? "inicio" : estacion;
}

/** Lo cargado solo cuenta desde la estación 4; antes el chat no sabe de productos ni de precios. */
function cargadosVisibles(tipo: TipoDeChat, estacion: EstacionDeLaRuta, cargados: readonly CargadoDeVistaPrevia[]) {
  if (numeroDeEstacion(estacion) < 4) return [];
  const kind = KIND_DEL_TIPO[tipo];
  return cargados.filter((c) => c.tipo === kind && c.nombre.trim());
}

/**
 * Los mensajes de prueba de una estación («toca una»). En la 4 y la 5 se suman frases con lo cargado
 * (por ejemplo «¿Cuánto vale Torta de zanahoria?»); en la 1 a la 3, lo cargado no se usa.
 */
export function sugerenciasPorEstacion(
  tipo: TipoDeChat,
  estacion: EstacionDeLaRuta,
  cargados: readonly CargadoDeVistaPrevia[] = [],
): SugerenciaDePrueba[] {
  const base = GUIONES[tipo][claveDelGuion(estacion)].map(([texto, r]) => ({ id: r, texto }));
  const visibles = cargadosVisibles(tipo, estacion, cargados);
  if (estacion !== "datos-probar" || visibles.length === 0) return base;
  const [primero, segundo] = visibles;
  const extra: SugerenciaDePrueba[] = [{ id: `precio:${primero.nombre}`, texto: preguntaPorElPrecio(tipo, primero.nombre) }];
  if (segundo) extra.push({ id: `precio:${segundo.nombre}`, texto: preguntaPorElPrecio(tipo, segundo.nombre) });
  return [...base, ...extra];
}

function preguntaPorElPrecio(tipo: TipoDeChat, nombre: string): string {
  if (tipo === "agenda") return i18nT("How much is {nombre}?", { nombre });
  if (tipo === "cobranza") return i18nT("Hi, I'm {nombre}. How much do I owe?", { nombre });
  if (tipo === "suscripciones") return i18nT("What does the {nombre} plan include?", { nombre });
  if (tipo === "inmobiliaria") return i18nT("What's {nombre} like?", { nombre });
  return i18nT("How much is {nombre}?", { nombre });
}

/** El rótulo sobre los mensajes de prueba: «Pruebas de «Datos del cliente» · toca una». */
export function rotuloDePruebas(estacion: EstacionDeLaRuta): string {
  return i18nT("“{tituloDeEstacion}” tests · tap one", { tituloDeEstacion: tituloDeEstacion(estacion) });
}

/** La leyenda del chat simulado. */
export const LEYENDA_DEL_CHAT = () => i18nT("This is a preview: it doesn't message anyone");

/** El primer mensaje del agente en el teléfono. */
export function saludoDePrueba(tipo: TipoDeChat, agente: string, negocio: string): MensajeDeVistaPrevia {
  const quien = i18nT("Hi, I'm {agente} from {negocio}.", { agente: agente || i18nT("your agent"), negocio: negocio || i18nT("your business") });
  const pregunta: Record<TipoDeChat, string> = {
    ventas: i18nT("What are you craving today?"),
    agenda: i18nT("Can I help you book an appointment?"),
    cobranza: i18nT("I'm writing about your account balance."),
    suscripciones: i18nT("Are you looking for a plan or already a member?"),
    inmobiliaria: i18nT("Are you looking to buy or rent?"),
    personal: i18nT("How can I help you today?||ayudo"),
  };
  return { tipo: "agente", texto: `${quien} ${pregunta[tipo]}` };
}

export type ContextoDePrueba = {
  agente: string;
  negocio: string;
  cargados?: readonly CargadoDeVistaPrevia[];
};

/**
 * La respuesta fija a un mensaje de prueba de `sugerenciasPorEstacion`. Sin red ni modelo. En las
 * estaciones 1 a 3 nunca lleva cifras; en la 4 y la 5, las tarjetas muestran el detalle cargado tal cual.
 */
export function respuestaDePrueba(
  tipo: TipoDeChat,
  estacion: EstacionDeLaRuta,
  id: string,
  { agente, negocio, cargados = [] }: ContextoDePrueba,
): MensajeDeVistaPrevia[] {
  const nombre = agente || i18nT("your agent");
  const neg = negocio || i18nT("your business");
  const visibles = cargadosVisibles(tipo, estacion, cargados);
  const di = (texto: string): MensajeDeVistaPrevia => ({ tipo: "agente", texto });

  if (id.startsWith("precio:")) {
    const elegido = visibles.find((c) => c.nombre === id.slice("precio:".length));
    if (elegido) return [di(tipo === "cobranza" ? i18nT("Here's your account statement:") : i18nT("Here's the thing:")), tarjetaDe(elegido.nombre, [elegido])];
    return [di(SIN_CARGADOS[tipo])];
  }

  const catalogo = (): MensajeDeVistaPrevia[] =>
    visibles.length > 0 ? [di(TITULO_DEL_CATALOGO[tipo].intro), tarjetaDe(TITULO_DEL_CATALOGO[tipo].titulo, visibles.slice(0, 4))] : [di(SIN_CARGADOS[tipo])];

  switch (id as Respuesta) {
    case "quien":
      return [di(QUIEN[tipo](nombre, neg))];
    case "que-hace":
      return visibles.length > 0 ? catalogo() : [di(i18nT("At {neg} I can help you choose and place your order. Looking for anything in particular?", { neg }))];
    case "donde":
      return [di(i18nT("I can share {neg}'s address and hours right here. Want me to send them?", { neg }))];
    case "pedido": {
      const [p] = visibles;
      return p
        ? [di(i18nT("Yes, we have {nombre}.", { nombre: p.nombre })), tarjetaDe(p.nombre, [p]), di(i18nT("Will you pick it up or should we send it?"))]
        : [di(i18nT("Sure. Which product do you want, and how many?"))];
    }
    case "pagos":
      return [di(i18nT("I'll tell you which payment methods {neg} has active and send you the details to pay.", { neg }))];
    case "encargo":
      return [di(i18nT("Happy to. What day do you need it, and for how many people?"))];
    case "domicilio":
      return [di(i18nT("Sure. What address and neighborhood should we send it to? I also need your name and a phone number."))];
    case "recoger":
      return [di(i18nT("Done. Whose name should I hold it under?"))];
    case "catalogo":
      return catalogo();
    case "agendar":
      return [di(i18nT("Sure. What day works best for you? I'll show you the open times on the calendar."))];
    case "cambiar":
      return [di(i18nT("Sure. What day do you want to move it to? I'll show you the open times."))];
    case "horarios":
      return [di(i18nT("I'll show you the days and times {neg} is open and book the one that works for you.", { neg }))];
    case "nombre-cita":
      return [di(i18nT("Happy to. Whose name should I book it under, and what email should I send the confirmation to?"))];
    case "otro-dia":
      return [di(i18nT("Sure. Tell me which day you prefer and I'll show you that day's open times."))];
    case "pagar":
      return [di(i18nT("I'll send you the details to pay your balance using the payment methods {neg} has active.", { neg }))];
    case "plazo":
      return [di(i18nT("I understand. What date can you pay? I'll note it as a promise to pay."))];
    case "ya-pague":
      return [di(i18nT("Thanks. Can you send me the receipt? I'll check it and confirm here."))];
    case "saldo":
      return [di(i18nT("To give you your balance, can you confirm your ID number?"))];
    case "planes":
      return visibles.length > 0 ? catalogo() : [di(i18nT("I'll tell you about our plans and what each one includes. Looking for anything in particular?"))];
    case "cambiar-plan":
      return [di(i18nT("Sure. Which plan do you want to move to? I'll tell you what changes before doing it."))];
    case "inmuebles":
      return visibles.length > 0 ? catalogo() : [di(i18nT("Sure. What are you looking for, in which area and on what budget? I'll show you what's available in the inventory."))];
    case "visita":
      return [di(i18nT("Happy to. Which property are you interested in, and what day works best for a viewing?"))];
    case "arriendo":
      return [di(i18nT("I'll tell you whether it's available for rent and on what terms. Which property are you interested in?"))];
    case "recordatorio":
      return [di(i18nT("Done. What day and time do you want me to remind you?"))];
    case "mi-agenda":
      return [di(i18nT("I'll read you what's on your calendar and let you know if anything overlaps."))];
    case "mis-pagos":
      return [di(i18nT("I'll show you your pending payments and when each one is due. I don't pay anything unless you confirm it."))];
    case "persona":
      return [di(i18nT("I'll hand you off to someone on the {neg} team so they can continue with you here.", { neg }))];
    default:
      return [di(RESPUESTA_SIN_HABILIDAD())];
  }
}

const QUIEN: Record<TipoDeChat, (agente: string, negocio: string) => string> = {
  ventas: (a, n) => i18nT("I'm {a} from {n}. I can help with orders, prices and deliveries.", { a, n }),
  agenda: (a, n) => i18nT("I'm {a} from {n}. I book, change and confirm appointments.", { a, n }),
  cobranza: (a, n) => i18nT("I'm {a} from {n}. I'll give you your account balance and we can agree on a payment date.", { a, n }),
  suscripciones: (a, n) => i18nT("I'm {a} from {n}. I can help with plans, payments and plan changes.", { a, n }),
  inmobiliaria: (a, n) => i18nT("I'm {a} from {n}. I'll show you properties and arrange your visit.", { a, n }),
  personal: (a) => i18nT("I'm {a}, your personal assistant. I help with your calendar, payments and reminders.", { a }),
};

const TITULO_DEL_CATALOGO: Record<TipoDeChat, { intro: string; titulo: string }> = localized(() => ({
  ventas: { intro: i18nT("This is what we have:"), titulo: i18nT("Products") },
  agenda: { intro: i18nT("This is what you can book:"), titulo: i18nT("Services") },
  cobranza: { intro: i18nT("Here's your account statement:"), titulo: i18nT("Account statement") },
  suscripciones: { intro: i18nT("These are the plans:"), titulo: i18nT("Plans") },
  inmobiliaria: { intro: i18nT("This is what we have:"), titulo: i18nT("Properties") },
  personal: { intro: i18nT("This is what you have:"), titulo: i18nT("Your calendar") },
}));

/** Lo que dice cuando todavía no hay nada cargado: invita a cargar, sin inventar. */
const SIN_CARGADOS: Record<TipoDeChat, string> = localized(() => ({
  ventas: i18nT("When you upload your products, I'll show them here with the prices you set."),
  agenda: i18nT("When you upload your services, I'll show them here with their duration and price."),
  cobranza: i18nT("When you upload your portfolio, I'll show each customer's balance here."),
  suscripciones: i18nT("When you upload your plans, I'll show them here with what they include."),
  inmobiliaria: i18nT("When you upload your inventory, I'll show the properties here with what you record for each one."),
  personal: i18nT("When you connect your calendar, I'll read it to you here."),
}));

function tarjetaDe(titulo: string, cargados: readonly CargadoDeVistaPrevia[]): MensajeDeVistaPrevia {
  return { tipo: "tarjeta", texto: titulo, filas: cargados.map((c) => ({ nombre: c.nombre, detalle: c.detalle?.trim() || null })) };
}
