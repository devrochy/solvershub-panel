<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Idioma y direcciones: inglés por defecto

El inglés es el idioma principal de la interfaz. El panel abre en español o en inglés según el país de la visita (`CF-IPCountry`, `lib/i18n/locale.ts`); lo que la persona elige en el selector manda.

- **Textos.** Se escriben en inglés dentro de `t("…")` (o `tr` si llevan etiquetas) y su español va en `lib/i18n/es.json`. `lib/i18n/catalogo.test.ts` falla si falta una traducción, si sobra o si hay español escrito a mano en el JSX. No ve los demás textos (`setError("…")`, `Alert.alert`, objetos): esos dependen de quien escribe y revisa.
- **Constantes de módulo con textos.** Van en `localized(() => …)`: si se resuelven al importar, quedan en un solo idioma.
- **Un mismo inglés con dos sentidos.** Se distingue con `||`: `t("Active||agent")`.
- **No se traducen** los datos del negocio ni lo que lee o dice el agente: nombres, frases, palabras de escalamiento y plantillas de mensajes. Tampoco las claves que se comparan con la API.
- **Textos de la API.** El backend escribe sus errores y catálogos en español; `lib/i18n/api.json` tiene su inglés. Un error o un rótulo nuevo del backend necesita su fila ahí, y el archivo es el mismo en el panel y en la app.
- **Direcciones.** Páginas y rutas de `app/api` van en inglés, en minúsculas y con guiones (`/agents/new`). Si renombras una, agrega la anterior a `lib/legacy-routes.ts`: hay correos, avisos y apps instaladas que la usan. `/api/pack/*` es la excepción, porque repite las rutas del backend.

Palabras que ya elegimos: agentes `agents`, clientes `customers`, conexiones `connections`, conversaciones `conversations`, cobranza `collections`, cartera `portfolio`, gestor `collector`, citas `appointments`, suscripciones `subscriptions`, facturación `invoicing`, inmobiliaria `real-estate`, colaboradores `collaborators`, pruebas `testing`, configuración `settings`.
