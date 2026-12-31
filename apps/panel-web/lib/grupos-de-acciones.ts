import { localized, localizedList, t as i18nT } from "@/lib/i18n";

/**
 * Grupos y nombres legibles de las acciones de un agente (fase 5a de la SPEC «habilidades por agente»,
 * ADR-0190).
 *
 * El grupo lo manda la API (`group` de `GET /admin/agents/{id}/actions`, agent-core#746) y aquí solo se le
 * pone título y descripción, con los mismos textos que la APK. El mapa por nombre queda para el nombre
 * legible de cada acción y como respaldo del grupo cuando la API no lo trae: las acciones del core
 * (pasar a una persona, el perfil del cliente…) no vienen en esa lista, salvo las de suscripciones, y
 * no llega nada si la API no responde.
 */

export type GrupoDeAcciones = { id: string; titulo: string; descripcion: string };

/** En el orden en que se muestran. «Otras acciones» va siempre al final: nada se queda sin mostrar. */
export const GRUPOS_DE_ACCIONES: GrupoDeAcciones[] = localizedList(() => [
  { id: "pedidos", titulo: i18nT("Orders"), descripcion: i18nT("Create and track your customers' orders.") },
  { id: "cotizaciones", titulo: i18nT("Quotes"), descripcion: i18nT("Prepare and confirm quotes.") },
  { id: "catalogo", titulo: i18nT("Catalog"), descripcion: i18nT("Look up products, recommend them and apply promotions.") },
  { id: "citas", titulo: i18nT("Appointments"), descripcion: i18nT("Book, move and cancel appointments in your calendars.") },
  { id: "disponibilidad", titulo: i18nT("Availability"), descripcion: i18nT("Check open times, calendars and appointment types.") },
  { id: "cartera", titulo: i18nT("Portfolio"), descripcion: i18nT("Balances, payments and account statements.") },
  { id: "promesas", titulo: i18nT("Promises to pay"), descripcion: i18nT("Negotiate and record promises to pay.") },
  { id: "suscripciones", titulo: i18nT("Subscriptions"), descripcion: i18nT("Plans, enrollments, pauses and cancellations.") },
  { id: "pagos", titulo: i18nT("Payments"), descripcion: i18nT("Payment links and payment confirmation.") },
  { id: "facturacion", titulo: i18nT("Invoicing"), descripcion: i18nT("Your customers' tax details and invoices.") },
  { id: "busqueda", titulo: i18nT("Search||busqueda"), descripcion: i18nT("Find and compare properties.") },
  { id: "ubicacion", titulo: i18nT("Location"), descripcion: i18nT("Recognize neighborhoods and areas.") },
  { id: "entorno", titulo: i18nT("Surroundings"), descripcion: i18nT("What's nearby and how long it takes to get there.") },
  { id: "visitas", titulo: i18nT("Visits"), descripcion: i18nT("Book, move and cancel visits.") },
  { id: "captacion", titulo: i18nT("Listing intake"), descripcion: i18nT("Take in properties from owners.") },
  { id: "arriendo", titulo: i18nT("Rent"), descripcion: i18nT("Collect the rent.") },
  { id: "precio_sugerido", titulo: i18nT("Suggested price"), descripcion: i18nT("Give guidance on a property's price.") },
  { id: "recordatorios", titulo: i18nT("Reminders"), descripcion: i18nT("Create, view, change and cancel reminders.") },
  { id: "leads", titulo: "Leads", descripcion: i18nT("Record and qualify first-time inquirers.") },
  { id: "clientes", titulo: i18nT("Customers"), descripcion: i18nT("What the agent knows and remembers about each customer.") },
  { id: "conversacion", titulo: i18nT("Conversation"), descripcion: i18nT("Hand off to a person, leave notes and send messages.") },
  { id: "conocimiento", titulo: i18nT("Knowledge"), descripcion: i18nT("Search the business's documents.") },
  { id: "otras", titulo: i18nT("Other actions"), descripcion: i18nT("The business's own actions, or ones that don't have a group yet.") },
]);

const OTRAS = "otras";

/** Nombre de cada acción conocida, por su nombre en el AgentSpec, y su grupo de respaldo (el mismo de la API). */
const ACCIONES: Record<string, { grupo: string; nombre: string }> = localized(() => ({
  // Ventas: pedidos, cotizaciones, catálogo y leads.
  generar_cotizacion: { grupo: "cotizaciones", nombre: i18nT("Prepare a quote") },
  aplicar_promocion: { grupo: "catalogo", nombre: i18nT("Apply a promotion") },
  confirmar_cotizacion: { grupo: "cotizaciones", nombre: i18nT("Confirm the quote") },
  crear_pedido: { grupo: "pedidos", nombre: i18nT("Create the order") },
  agregar_item_pedido: { grupo: "pedidos", nombre: i18nT("Add products to the order") },
  consultar_estado_pedido: { grupo: "pedidos", nombre: i18nT("Check an order's status") },
  consultar_inventario: { grupo: "catalogo", nombre: i18nT("Check inventory") },
  recomendar_producto: { grupo: "catalogo", nombre: i18nT("Recommend products") },
  crear_lead: { grupo: "leads", nombre: i18nT("Record a lead") },
  calificar_lead: { grupo: "leads", nombre: i18nT("Qualify a lead") },
  actualizar_lead: { grupo: "leads", nombre: i18nT("Update a lead's details") },
  // Pagos (Wompi).
  confirmar_pago_pedido: { grupo: "pagos", nombre: i18nT("Confirm an order's payment") },
  verificar_pago_pedido: { grupo: "pagos", nombre: i18nT("Verify an order's payment") },
  sub_link_pago: { grupo: "suscripciones", nombre: i18nT("Send a subscription's payment link") },
  cob_link_suscripcion: { grupo: "pagos", nombre: i18nT("Send the payment link for a subscription being collected") },
  // Agenda: citas y disponibilidad.
  create_calendar_event: { grupo: "citas", nombre: i18nT("Book an appointment") },
  update_calendar_event: { grupo: "citas", nombre: i18nT("Move an appointment") },
  cancel_calendar_event: { grupo: "citas", nombre: i18nT("Cancel an appointment") },
  check_availability: { grupo: "disponibilidad", nombre: i18nT("Check availability") },
  find_next_available: { grupo: "disponibilidad", nombre: i18nT("Find the next open slot") },
  list_client_appointments: { grupo: "citas", nombre: i18nT("View the customer's appointments") },
  list_calendars: { grupo: "disponibilidad", nombre: i18nT("View calendars") },
  list_appointment_types: { grupo: "disponibilidad", nombre: i18nT("View appointment types") },
  // Cobranza: cartera, promesas y suscripciones.
  cob_consultar_saldo: { grupo: "cartera", nombre: i18nT("Check the balance") },
  cob_estado_cuenta: { grupo: "cartera", nombre: i18nT("Send the account statement") },
  cob_evaluar_negociacion: { grupo: "promesas", nombre: i18nT("Evaluate a negotiation") },
  cob_opciones_promesa: { grupo: "promesas", nombre: i18nT("Offer promise-to-pay options") },
  cob_registrar_promesa_pago: { grupo: "promesas", nombre: i18nT("Record a promise to pay") },
  cob_registrar_promesa_saldo: { grupo: "promesas", nombre: i18nT("Record a promise on the balance") },
  cob_registrar_abono: { grupo: "cartera", nombre: i18nT("Record a payment") },
  cob_consultar_suscripcion: { grupo: "suscripciones", nombre: i18nT("Look up a subscription being collected") },
  cob_crear_suscripcion: { grupo: "suscripciones", nombre: i18nT("Create a subscription to collect") },
  cob_pausar_suscripcion: { grupo: "suscripciones", nombre: i18nT("Pause a subscription being collected") },
  cob_cancelar_suscripcion: { grupo: "suscripciones", nombre: i18nT("Cancel a subscription being collected") },
  cob_renovar_suscripcion: { grupo: "suscripciones", nombre: i18nT("Renew a subscription being collected") },
  // Suscripciones.
  sub_listar_planes: { grupo: "suscripciones", nombre: i18nT("Show the plans") },
  sub_cotizar_inscripcion: { grupo: "suscripciones", nombre: i18nT("Quote a plan enrollment") },
  sub_inscribir: { grupo: "suscripciones", nombre: i18nT("Enroll in a plan") },
  sub_confirmar_inscripcion: { grupo: "suscripciones", nombre: i18nT("Confirm the enrollment") },
  sub_consultar: { grupo: "suscripciones", nombre: i18nT("Look up the subscription") },
  sub_cotizar_cambio_plan: { grupo: "suscripciones", nombre: i18nT("Quote a plan change") },
  sub_cambiar_plan: { grupo: "suscripciones", nombre: i18nT("Change plans") },
  sub_aplicar_cambio_plan: { grupo: "suscripciones", nombre: i18nT("Apply the plan change") },
  sub_pausar: { grupo: "suscripciones", nombre: i18nT("Pause the subscription") },
  sub_cancelar: { grupo: "suscripciones", nombre: i18nT("Cancel the subscription") },
  // Facturación.
  registrar_datos_fiscales_cliente: { grupo: "facturacion", nombre: i18nT("Save invoicing details") },
  consultar_factura: { grupo: "facturacion", nombre: i18nT("Look up an invoice") },
  reenviar_factura: { grupo: "facturacion", nombre: i18nT("Resend an invoice") },
  // Inmobiliaria.
  inmo_resolver_ubicacion: { grupo: "ubicacion", nombre: i18nT("Recognize the neighborhood or area") },
  inmo_buscar: { grupo: "busqueda", nombre: i18nT("Search properties") },
  inmo_registrar_feedback: { grupo: "busqueda", nombre: i18nT("Note what the customer liked") },
  inmo_perfil_actual: { grupo: "busqueda", nombre: i18nT("View what the customer is looking for") },
  inmo_ver_ficha: { grupo: "busqueda", nombre: i18nT("Show a property's details") },
  inmo_comparar: { grupo: "busqueda", nombre: i18nT("Compare properties") },
  inmo_activar_alertas: { grupo: "busqueda", nombre: i18nT("Notify when a similar property comes in") },
  inmo_entorno: { grupo: "entorno", nombre: i18nT("Say what's nearby") },
  inmo_desplazamiento: { grupo: "entorno", nombre: i18nT("Calculate how long it takes to get there") },
  inmo_guardar_destino: { grupo: "entorno", nombre: i18nT("Save a customer's frequent place") },
  inmo_link_canon: { grupo: "arriendo", nombre: i18nT("Send the link to pay rent") },
  inmo_precio_sugerido: { grupo: "precio_sugerido", nombre: i18nT("Suggest a price") },
  inmo_iniciar_captacion: { grupo: "captacion", nombre: i18nT("Take in a property from an owner") },
  inmo_actualizar_captacion: { grupo: "captacion", nombre: i18nT("Complete the received property's details") },
  inmo_enviar_captacion: { grupo: "captacion", nombre: i18nT("Send the received property for review") },
  inmo_disponibilidad_visita: { grupo: "visitas", nombre: i18nT("Check visit times") },
  inmo_agendar_visita: { grupo: "visitas", nombre: i18nT("Book a visit") },
  inmo_reprogramar_visita: { grupo: "visitas", nombre: i18nT("Move a visit") },
  inmo_cancelar_visita: { grupo: "visitas", nombre: i18nT("Cancel a visit") },
  inmo_registrar_encuesta: { grupo: "visitas", nombre: i18nT("Save feedback on the visit") },
  // Asistente personal.
  pers_crear_recordatorio: { grupo: "recordatorios", nombre: i18nT("Create a reminder") },
  pers_listar_recordatorios: { grupo: "recordatorios", nombre: i18nT("View reminders") },
  pers_cambiar_recordatorio: { grupo: "recordatorios", nombre: i18nT("Change a reminder") },
  pers_cancelar_recordatorio: { grupo: "recordatorios", nombre: i18nT("Cancel a reminder") },
  // Clientes y memoria.
  pedir_telefono: { grupo: "clientes", nombre: i18nT("Ask for the phone number") },
  get_customer_profile: { grupo: "clientes", nombre: i18nT("View the customer's profile") },
  update_customer_profile: { grupo: "clientes", nombre: i18nT("Update the customer's profile") },
  consultar_datos_cliente: { grupo: "clientes", nombre: i18nT("Look up the customer's details") },
  responder_aviso_datos: { grupo: "clientes", nombre: i18nT("Answer the customer's data notice") },
  consultar_historial_cliente: { grupo: "clientes", nombre: i18nT("Look up the customer's history") },
  remember_fact: { grupo: "clientes", nombre: i18nT("Remember a detail about the customer") },
  search_memories: { grupo: "clientes", nombre: i18nT("Search what it remembers") },
  // Conversación.
  escalate_to_human: { grupo: "conversacion", nombre: i18nT("Hand off the conversation to a person") },
  set_conversation_note: { grupo: "conversacion", nombre: i18nT("Leave a note on the conversation") },
  send_email: { grupo: "conversacion", nombre: i18nT("Send an email") },
  enviar_plantilla_opciones: { grupo: "conversacion", nombre: i18nT("Send options with buttons") },
  load_playbook: { grupo: "conversacion", nombre: i18nT("Look up a superpower's instructions") },
  get_conversation_usage: { grupo: "conversacion", nombre: i18nT("Check the conversation's usage") },
  // Conocimiento.
  buscar_conocimiento: { grupo: "conocimiento", nombre: i18nT("Search your documents") },
}));

/** Respaldo para acciones que ni la API ni el mapa agrupan: el grupo por el prefijo o la palabra del nombre. */
function grupoPorNombre(tool: string): string {
  if (tool.startsWith("cob_")) {
    if (tool.endsWith("_suscripcion")) return "suscripciones";
    return /promesa|negociacion/.test(tool) ? "promesas" : "cartera";
  }
  if (tool.startsWith("sub_")) return "suscripciones";
  if (/availab/.test(tool)) return "disponibilidad";
  if (/calendar|appointment/.test(tool)) return "citas";
  if (/cotizacion/.test(tool)) return "cotizaciones";
  if (/pedido/.test(tool)) return "pedidos";
  if (/lead/.test(tool)) return "leads";
  return OTRAS;
}

/** `crear_pedido` → «Crear pedido». Sin `humanizar`, que corta en el último punto y juntaría grupos distintos. */
function enPalabras(texto: string): string {
  const t = texto.replace(/[_-]+/g, " ").trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/**
 * Grupo de una acción: el que manda la API si viene; si no, el del mapa o el del nombre. «otras» de la API
 * quiere decir que la habilidad no le puso grupo, así que no le gana al mapa. Un grupo que el panel aún no
 * conoce se muestra con su clave en palabras («nuevo_grupo» → «Nuevo grupo»), no se pierde.
 */
export function grupoDeAccion(tool: string, grupoDeLaApi?: string | null): GrupoDeAcciones {
  const deLaApi = grupoDeLaApi?.trim();
  const id = (deLaApi && deLaApi !== OTRAS ? deLaApi : undefined) ?? ACCIONES[tool]?.grupo ?? grupoPorNombre(tool);
  return GRUPOS_DE_ACCIONES.find((g) => g.id === id) ?? { id, titulo: enPalabras(id), descripcion: "" };
}

/** Nombre de la acción para el dueño: el del mapa o el nombre técnico en palabras («crear pedido» → «Crear pedido»). */
export function nombreDeAccion(tool: string): string {
  return ACCIONES[tool]?.nombre ?? enPalabras(tool);
}

/**
 * Acciones agrupadas: primero los grupos conocidos en el orden de `GRUPOS_DE_ACCIONES`, luego los que el
 * panel no conoce (en el orden en que aparecen) y al final «Otras acciones». Dentro del grupo, en el orden
 * en que llegaron. `grupo` es el de la API; sin él se usa el respaldo por nombre.
 */
export function agruparAcciones<T extends { tool: string; grupo?: string | null }>(
  acciones: T[],
): { grupo: GrupoDeAcciones; acciones: T[] }[] {
  const conocidos = GRUPOS_DE_ACCIONES.map((g) => g.id);
  const orden = (id: string) => {
    if (id === OTRAS) return Infinity;
    const i = conocidos.indexOf(id);
    return i >= 0 ? i : conocidos.length;
  };
  const porGrupo = new Map<string, { grupo: GrupoDeAcciones; acciones: T[] }>();
  for (const accion of acciones) {
    const grupo = grupoDeAccion(accion.tool, accion.grupo);
    const entrada = porGrupo.get(grupo.id) ?? { grupo, acciones: [] };
    entrada.acciones.push(accion);
    porGrupo.set(grupo.id, entrada);
  }
  return [...porGrupo.values()].sort((a, b) => orden(a.grupo.id) - orden(b.grupo.id));
}

/** Solo para el test: los nombres que el mapa conoce. */
export const ACCIONES_CONOCIDAS = localizedList(() => Object.keys(ACCIONES));
