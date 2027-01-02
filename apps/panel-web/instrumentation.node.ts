/**
 * Idioma de cada petición (`lib/i18n`). Next no da una forma síncrona de leer la cookie desde un módulo compartido por
 * servidor y cliente, así que se guarda en un AsyncLocalStorage al empezar la petición: páginas, metadatos, rutas del
 * BFF y el primer render de los componentes de cliente leen el mismo valor, sin mezclarse entre peticiones.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { subscribe } from "node:diagnostics_channel";
import type { IncomingMessage } from "node:http";

import { CATALOGO_ES } from "./lib/i18n/catalog";
import { localeForVisit, type Locale } from "./lib/i18n/locale";

const peticion = new AsyncLocalStorage<Locale>();
const raiz = globalThis as unknown as { __shI18n?: object };
raiz.__shI18n = { ...raiz.__shI18n, peticion, es: CATALOGO_ES };

subscribe("http.server.request.start", (mensaje) => {
  const { request } = mensaje as { request: IncomingMessage };
  const { cookie, "cf-ipcountry": pais, "accept-language": acepta } = request.headers;
  peticion.enterWith(localeForVisit({ cookie, pais, acepta }));
});
